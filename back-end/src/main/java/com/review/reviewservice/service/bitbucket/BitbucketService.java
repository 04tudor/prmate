package com.review.reviewservice.service.bitbucket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.dto.*;
import com.review.reviewservice.dto.bitbucket.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;

import java.util.ArrayList;
import java.util.List;

/**
 *  all Bitbucket operations.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketService {

    private final BitbucketApiClient apiClient;
    private final BitbucketRepositoryService repositoryService;
    private final BitbucketFileService fileService;
    private final BitbucketCommentService commentService;
    private final BitbucketAnalyzeService auditService;
    private final ObjectMapper objectMapper;


    public List<RepositoryPermissionDto> getUserRepositoryPermissions(String username) {
        return repositoryService.getUserRepositoryPermissions(username);
    }

    public List<String> getRepositoryBranches(String repoFullName, String username) {
        return repositoryService.getRepositoryBranches(repoFullName, username);
    }


    public List<FileData> getModifiedFiles(BitbucketPullRequestPayload payload, String username) {
        try {
            String diffstatHref = payload.getPullRequest().getLinks().getDiffstat().getHref();
            var diffstatUrl = BitbucketUrlUtils.toUri(diffstatHref);

            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            ResponseEntity<DiffstatResponse> response = apiClient.exchange(
                    diffstatUrl, HttpMethod.GET, request, DiffstatResponse.class);

            return extractFilesFromDiffstatResponse(response, request);

        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (getModifiedFiles): status={}, response={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
            throw e;
        } catch (Exception e) {
            log.error("Error extracting modified files from PR: {}", e.getMessage(), e);
            return new ArrayList<>();
        }
    }

    public List<FileData> getModifiedFilesFromPush(
            BitbucketPushPayload payload,
            String commitHash,
            String username) {

        try {
            String diffstatUrl = String.format(
                    "%s/repositories/%s/diffstat/%s",
                    apiClient.getApiUrl(),
                    payload.getRepository().getFullName(),
                    commitHash
            );

            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            ResponseEntity<DiffstatResponse> diffstatResponse = apiClient.exchange(
                    BitbucketUrlUtils.toUri(diffstatUrl),
                    HttpMethod.GET,
                    request,
                    DiffstatResponse.class);

            return extractFilesFromDiffstatResponse(
                    diffstatResponse,
                    request,
                    payload.getRepository().getFullName(),
                    commitHash
            );

        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (getModifiedFilesFromPush): status={}, response={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
            return new ArrayList<>();
        } catch (Exception e) {
            log.error("Error extracting modified files from push: {}", e.getMessage(), e);
            return new ArrayList<>();
        }
    }

    public List<FileData> getModifiedFilesForPR(String repoFullName, Long prId, String username) {
        return fileService.getModifiedFilesForPR(repoFullName, prId, username);
    }

    public List<FileData> getModifiedFilesForCommit(String repoFullName, String commitHash, String username) {
        return fileService.getModifiedFilesForCommit(repoFullName, commitHash, username);
    }

    public List<FileData> getAllRepositoryFiles(String repoFullName, String branch, String username) {
        String defaultBranch = repositoryService.getDefaultBranch(repoFullName, username);
        return fileService.getAllRepositoryFiles(repoFullName, branch, username, defaultBranch);
    }

    public List<FileData> getAllRepositoryFilesForProjectAnalysis(String repoFullName, String branch, String username) {
        String defaultBranch = repositoryService.getDefaultBranch(repoFullName, username);
        return fileService.getAllRepositoryFilesForProjectAnalysis(repoFullName, branch, username, defaultBranch);
    }


    public void postCommentToPullRequest(BitbucketPullRequestPayload payload, String comment, String username) {
        try {
            String commentUrl = String.format(
                    "%s/repositories/%s/pullrequests/%s/comments",
                    apiClient.getApiUrl(),
                    payload.getRepository().getFullName(),
                    payload.getPullRequest().getId()
            );

            ObjectNode payloadNode = objectMapper.createObjectNode();
            ObjectNode contentNode = objectMapper.createObjectNode();
            contentNode.put("raw", comment);
            payloadNode.set("content", contentNode);

            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<String> entity = new HttpEntity<>(
                    objectMapper.writeValueAsString(payloadNode), headers);

            apiClient.exchange(BitbucketUrlUtils.toUri(commentUrl), HttpMethod.POST, entity);
            log.info("General comment posted successfully to PR #{}", payload.getPullRequest().getId());

        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (postComment): status={}, response={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
        } catch (Exception e) {
            log.error("Error posting general comment: {}", e.getMessage(), e);
        }
    }

    public void postInlineCommentToPullRequest(BitbucketPullRequestPayload payload,
                                               InlineComment inlineComment, String username) {
        try {
            if (!inlineComment.isValid()) {
                log.warn("Invalid inline comment: {}", inlineComment);
                return;
            }

            String commentUrl = String.format(
                    "%s/repositories/%s/pullrequests/%s/comments",
                    apiClient.getApiUrl(),
                    payload.getRepository().getFullName(),
                    payload.getPullRequest().getId()
            );

            ObjectNode commentPayload = objectMapper.createObjectNode();
            ObjectNode contentNode = objectMapper.createObjectNode();
            contentNode.put("raw", inlineComment.comment());
            commentPayload.set("content", contentNode);

            ObjectNode inlineNode = objectMapper.createObjectNode();
            String normalizedPath = inlineComment.path()
                    .trim()
                    .replaceAll("^/+", "")
                    .replaceAll("\\\\", "/");

            inlineNode.put("path", normalizedPath);
            inlineNode.put("to", inlineComment.lineNumber());
            commentPayload.set("inline", inlineNode);

            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<String> entity = new HttpEntity<>(
                    objectMapper.writeValueAsString(commentPayload), headers);

            ResponseEntity<String> response = apiClient.exchange(
                    BitbucketUrlUtils.toUri(commentUrl), HttpMethod.POST, entity);

            if (!response.getStatusCode().is2xxSuccessful()) {
                log.warn("Unexpected response status: {}", response.getStatusCode());
            }

        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (postInlineComment): status={}, response={}, comment={}",
                    e.getStatusCode(), e.getResponseBodyAsString(), inlineComment);

            if (e.getStatusCode() == HttpStatus.BAD_REQUEST) {
                log.error("Bad request - likely invalid line number {} or path '{}'",
                        inlineComment.lineNumber(), inlineComment.path());
            }
        } catch (Exception e) {
            log.error("Error posting inline comment: {}, comment: {}",
                    e.getMessage(), inlineComment, e);
        }
    }

    public void postCommentToPush(
            BitbucketPushPayload payload,
            String commitHash,
            String comment,
            String username) {

        commentService.postCommentToCommit(
                payload.getRepository().getFullName(),
                commitHash,
                comment,
                username
        );
    }

    public void postCommentToPR(String repoFullName, Long prId, String comment, String username) {
        commentService.postCommentToPR(repoFullName, prId, comment, username);
    }

    public void postCommentToPush(String repoFullName, String commitHash, String comment, String username) {
        commentService.postCommentToCommit(repoFullName, commitHash, comment, username);
    }

    public int postInlineCommentsToPR(String repoFullName, Long prId,
                                       List<InlineComment> comments, String username) {
        return commentService.postInlineCommentsToPR(repoFullName, prId, comments, username);
    }


    public ProjectAuditData collectProjectAuditData(
            String repoFullName, String branch, String username) {
        return auditService.collectProjectAuditData(repoFullName, branch, username);
    }


    private List<FileData> extractFilesFromDiffstatResponse(
            ResponseEntity<DiffstatResponse> response,
            HttpEntity<Void> request) {

        List<FileData> rawFiles = new ArrayList<>();

        if (response.getBody() != null && response.getBody().getValues() != null) {
            for (DiffstatEntry entry : response.getBody().getValues()) {
                FileInfo file = entry.getNewFile();
                if (file != null && file.getPath() != null) {
                    String fileContentUrl = file.getLinks().getSelf().getHref();
                    try {
                        ResponseEntity<String> contentResponse = apiClient.exchange(
                                BitbucketUrlUtils.toUri(fileContentUrl), HttpMethod.GET, request, String.class);
                        String content = contentResponse.getBody();
                        if (content != null) {
                            rawFiles.add(new FileData(file.getPath(), content));
                        }
                    } catch (Exception e) {
                        log.warn("Could not download file content: {} - {}", file.getPath(), e.getMessage());
                    }
                }
            }
        }

        return fileService.filterRelevantFiles(rawFiles);
    }

    private List<FileData> extractFilesFromDiffstatResponse(
            ResponseEntity<DiffstatResponse> response,
            HttpEntity<Void> request,
            String repoFullName,
            String commitHash) {

        List<FileData> rawFiles = new ArrayList<>();

        if (response.getBody() != null && response.getBody().getValues() != null) {
            for (DiffstatEntry entry : response.getBody().getValues()) {
                FileInfo newFile = entry.getNewFile();

                if (newFile != null && newFile.getPath() != null) {
                    String fileUrl = BitbucketUrlUtils.buildSrcUrl(
                            apiClient.getApiUrl(),
                            repoFullName,
                            commitHash,
                            newFile.getPath()
                    );

                    try {
                        ResponseEntity<String> contentResponse = apiClient.exchange(
                                BitbucketUrlUtils.toUri(fileUrl),
                                HttpMethod.GET,
                                request,
                                String.class);

                        String content = contentResponse.getBody();
                        if (content != null) {
                            rawFiles.add(new FileData(newFile.getPath(), content));
                        }
                    } catch (Exception e) {
                        log.warn("Could not download file content: {} - {}",
                                newFile.getPath(), e.getMessage());
                    }
                }
            }
        }

        return fileService.filterRelevantFiles(rawFiles);
    }
}
