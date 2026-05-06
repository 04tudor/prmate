package com.review.reviewservice.service.bitbucket;

import com.review.reviewservice.dto.bitbucket.InlineComment;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;

import java.util.List;
import java.util.Map;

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
        int successCount = 0;
        int failCount = 0;

        for (InlineComment comment : comments) {
            try {
                if (!comment.isValid()) {
                    log.warn("Invalid inline comment skipped: {}", comment);
                    failCount++;
                    continue;
                }

                String url = String.format(
                        "%s/repositories/%s/pullrequests/%d/comments",
                        apiClient.getApiUrl(),
                        repoFullName,
                        prId
                );

                String normalizedPath = normalizePath(comment.path());

                Map<String, Object> body = Map.of(
                        "content", Map.of("raw", comment.comment()),
                        "inline", Map.of(
                                "path", normalizedPath,
                                "to", comment.lineNumber()
                        )
                );

                apiClient.post(url, body, username);
                successCount++;
                log.debug("Posted inline comment to {}:{}", normalizedPath, comment.lineNumber());

            } catch (HttpClientErrorException e) {
                failCount++;
                if (e.getStatusCode() == HttpStatus.BAD_REQUEST) {
                    log.error("Bitbucket rejected inline comment - invalid line {} or path '{}'. Response: {}",
                            comment.lineNumber(), comment.path(), e.getResponseBodyAsString());
                } else {
                    log.warn("Failed to post inline comment to {}:{} - HTTP {}: {}",
                            comment.path(), comment.lineNumber(), e.getStatusCode(), e.getMessage());
                }
            } catch (Exception e) {
                failCount++;
                log.warn("Failed to post inline comment to {}:{} - {}",
                        comment.path(), comment.lineNumber(), e.getMessage());
            }
        }

        return successCount;
    }

    private String normalizePath(String path) {
        return path.trim()
                .replaceAll("^/+", "")
                .replaceAll("\\\\", "/");
    }
}