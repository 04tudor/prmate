package com.review.reviewservice.service.bitbucket;

import com.review.reviewservice.dto.bitbucket.InlineComment;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 *  posting comments to PRs and commits ( general and inline).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketCommentService {

    private final BitbucketApiClient apiClient;

    public void postCommentToPR(String repoFullName, Long prId, String comment, String username) {
        try {
            String url = String.format(
                    "%s/repositories/%s/pullrequests/%d/comments",
                    apiClient.getApiUrl(),
                    repoFullName,
                    prId
            );

            Map<String, Object> body = Map.of("content", Map.of("raw", comment));
            apiClient.post(url, body, username);
            log.info("Comment posted successfully to PR #{}", prId);

        } catch (Exception e) {
            log.error("Error posting comment to PR #{}: {}", prId, e.getMessage(), e);
            throw new RuntimeException("Failed to post PR comment", e);
        }
    }

    public void postCommentToCommit(String repoFullName, String commitHash, String comment, String username) {
        try {
            String url = String.format(
                    "%s/repositories/%s/commit/%s/comments",
                    apiClient.getApiUrl(),
                    repoFullName,
                    commitHash
            );

            Map<String, Object> body = Map.of("content", Map.of("raw", comment));
            apiClient.post(url, body, username);
            log.info("Comment posted successfully to commit {}", commitHash.substring(0, 7));

        } catch (Exception e) {
            log.error("Error posting comment to commit {}: {}", commitHash, e.getMessage(), e);
            throw new RuntimeException("Failed to post commit comment", e);
        }
    }

    public int postInlineCommentsToPR(String repoFullName, Long prId,
                                       List<InlineComment> comments, String username) {
        if (comments == null || comments.isEmpty()) {
            return 0;
        }

        String url = String.format(
                "%s/repositories/%s/pullrequests/%d/comments",
                apiClient.getApiUrl(),
                repoFullName,
                prId
        );

        String accessToken = apiClient.getFreshAccessToken(username);
        AtomicInteger successCount = new AtomicInteger();
        AtomicInteger failCount = new AtomicInteger();
        int concurrency = Math.min(4, Math.max(1, comments.size()));
        ExecutorService executor = Executors.newFixedThreadPool(concurrency);
        List<CompletableFuture<Void>> futures = new ArrayList<>();

        try {
            for (InlineComment comment : comments) {
                futures.add(CompletableFuture.runAsync(
                        () -> postSingleInlineComment(url, comment, accessToken, successCount, failCount),
                        executor
                ));
            }

            CompletableFuture.allOf(futures.toArray(new CompletableFuture[0])).join();
        } finally {
            executor.shutdown();
        }

        log.info("Posted inline comments to PR #{}: success={}, failed={}, concurrency={}",
                prId, successCount.get(), failCount.get(), concurrency);
        return successCount.get();
    }

    private void postSingleInlineComment(String url,
                                         InlineComment comment,
                                         String accessToken,
                                         AtomicInteger successCount,
                                         AtomicInteger failCount) {
        try {
            if (!comment.isValid()) {
                log.warn("Invalid inline comment skipped: {}", comment);
                failCount.incrementAndGet();
                return;
            }

            String normalizedPath = normalizePath(comment.path());

            Map<String, Object> body = Map.of(
                    "content", Map.of("raw", comment.comment()),
                    "inline", Map.of(
                            "path", normalizedPath,
                            "to", comment.lineNumber()
                    )
            );

            apiClient.postWithAccessToken(url, body, accessToken);
            successCount.incrementAndGet();
            log.debug("Posted inline comment to {}:{}", normalizedPath, comment.lineNumber());

        } catch (HttpClientErrorException e) {
            failCount.incrementAndGet();
            if (e.getStatusCode() == HttpStatus.BAD_REQUEST) {
                log.error("Bitbucket rejected inline comment - invalid line {} or path '{}'. Response: {}",
                        comment.lineNumber(), comment.path(), e.getResponseBodyAsString());
            } else {
                log.warn("Failed to post inline comment to {}:{} - HTTP {}: {}",
                        comment.path(), comment.lineNumber(), e.getStatusCode(), e.getMessage());
            }
        } catch (Exception e) {
            failCount.incrementAndGet();
            log.warn("Failed to post inline comment to {}:{} - {}",
                    comment.path(), comment.lineNumber(), e.getMessage());
        }
    }

    private String normalizePath(String path) {
        return path.trim()
                .replaceAll("^/+", "")
                .replaceAll("\\\\", "/");
    }
}
