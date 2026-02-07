package com.review.reviewservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.config.BitbucketProperties;
import com.review.reviewservice.constants.ReviewConstants;
import com.review.reviewservice.dto.*;
import com.review.reviewservice.dto.bitbucket.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.security.oauth2.client.OAuth2AuthorizeRequest;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientManager;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketService {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final BitbucketProperties properties;
    private final OAuth2AuthorizedClientManager authorizedClientManager;

    private String getFreshAccessToken(String username) {
        OAuth2AuthorizeRequest authorizeRequest = OAuth2AuthorizeRequest
                .withClientRegistrationId("bitbucket-login")
                .principal(username)
                .build();

        OAuth2AuthorizedClient authorizedClient = authorizedClientManager.authorize(authorizeRequest);

        if (authorizedClient == null || authorizedClient.getAccessToken() == null) {
            throw new IllegalStateException("No valid Bitbucket token for user: " + username);
        }

        return authorizedClient.getAccessToken().getTokenValue();
    }

    private HttpHeaders createAuthHeaders(String accessToken) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        return headers;
    }

    public List<RepositoryPermissionDto> getUserRepositoryPermissions(String username) {
        List<RepositoryPermissionDto> repos = new ArrayList<>();
        String url = properties.getApiUrl() + "/user/permissions/repositories?pagelen=100";

        String accessToken = getFreshAccessToken(username);
        HttpHeaders headers = createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        try {
            while (url != null) {
                ResponseEntity<String> response = restTemplate.exchange(
                        url, HttpMethod.GET, request, String.class);

                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode values = root.path("values");

                if (values.isArray()) {
                    for (JsonNode val : values) {
                        JsonNode repoNode = val.path("repository");
                        if (!repoNode.isMissingNode()) {
                            repos.add(new RepositoryPermissionDto(
                                    repoNode.path("full_name").asText(),
                                    repoNode.path("uuid").asText(),
                                    repoNode.path("name").asText(),
                                    val.path("permission").asText()
                            ));
                        }
                    }
                }

                url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
            }
        } catch (Exception e) {
            log.error("Failed to fetch repository permissions for {}: {}", username, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch user repository permissions", e);
        }

        return repos;
    }

    public List<FileData> getModifiedFiles(BitbucketPullRequestPayload payload, String username) {
        String accessToken = getFreshAccessToken(username);
        HttpHeaders headers = createAuthHeaders(accessToken);

        List<FileData> rawFiles = new ArrayList<>();

        try {
            String diffstatHref = payload.getPullRequest().getLinks().getDiffstat().getHref();
            URI diffstatUrl = URI.create(diffstatHref);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            ResponseEntity<DiffstatResponse> response = restTemplate.exchange(
                    diffstatUrl, HttpMethod.GET, request, DiffstatResponse.class);

            if (response.getBody() != null && response.getBody().getValues() != null) {
                for (DiffstatEntry entry : response.getBody().getValues()) {
                    FileInfo file = entry.getNewFile();
                    if (file != null && file.getPath() != null) {
                        String fileContentUrl = file.getLinks().getSelf().getHref();
                        try {
                            ResponseEntity<String> contentResponse = restTemplate.exchange(
                                    URI.create(fileContentUrl), HttpMethod.GET, request, String.class);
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
        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (getModifiedFiles): status={}, response={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
            throw e;
        } catch (Exception e) {
            log.error("Error extracting modified files from PR: {}", e.getMessage(), e);
        }

        return filterRelevantFiles(rawFiles);
    }

    public List<FileData> getModifiedFilesFromPush(
            BitbucketPushPayload payload,
            String commitHash,
            String username) {

        String accessToken = getFreshAccessToken(username);
        HttpHeaders headers = createAuthHeaders(accessToken);

        List<FileData> rawFiles = new ArrayList<>();

        try {
            String diffstatUrl = String.format(
                    "%s/repositories/%s/diffstat/%s",
                    properties.getApiUrl(),
                    payload.getRepository().getFullName(),
                    commitHash
            );

            HttpEntity<Void> request = new HttpEntity<>(headers);

            ResponseEntity<DiffstatResponse> diffstatResponse = restTemplate.exchange(
                    URI.create(diffstatUrl),
                    HttpMethod.GET,
                    request,
                    DiffstatResponse.class);

            if (diffstatResponse.getBody() != null && diffstatResponse.getBody().getValues() != null) {
                for (DiffstatEntry entry : diffstatResponse.getBody().getValues()) {
                    FileInfo newFile = entry.getNewFile();


                    if (newFile != null && newFile.getPath() != null) {
                        String fileUrl = String.format(
                                "%s/repositories/%s/src/%s/%s",
                                properties.getApiUrl(),
                                payload.getRepository().getFullName(),
                                commitHash,
                                newFile.getPath()
                        );

                        try {
                            ResponseEntity<String> contentResponse = restTemplate.exchange(
                                    URI.create(fileUrl),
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

        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (getModifiedFilesFromPush): status={}, response={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
        } catch (Exception e) {
            log.error("Error extracting modified files from push: {}", e.getMessage(), e);
        }

        return filterRelevantFiles(rawFiles);
    }

    private List<FileData> filterRelevantFiles(List<FileData> allFiles) {
        if (allFiles.isEmpty()) return allFiles;

        return allFiles.stream()
                .filter(file -> file.getContent() != null && !file.getContent().isBlank())
                .filter(file -> file.getContent().length() <= ReviewConstants.MAX_FILE_SIZE_BYTES)
                .filter(file -> ReviewConstants.RELEVANT_CODE_EXTENSIONS.stream()
                        .anyMatch(ext -> file.getPath().toLowerCase().endsWith(ext)))
                .filter(file -> ReviewConstants.IGNORED_FILE_NAMES.stream()
                        .noneMatch(ignored -> file.getPath().contains(ignored)))
                .filter(file -> ReviewConstants.IGNORED_PATHS.stream()
                        .noneMatch(path -> file.getPath().contains(path)))
                .limit(ReviewConstants.MAX_FILES_FOR_REVIEW)
                .collect(Collectors.toList());
    }

    public void postCommentToPullRequest(BitbucketPullRequestPayload payload, String comment, String username) {
        try {
            String accessToken = getFreshAccessToken(username);
            HttpHeaders headers = createAuthHeaders(accessToken);

            String commentUrl = String.format(
                    "%s/repositories/%s/pullrequests/%s/comments",
                    properties.getApiUrl(),
                    payload.getRepository().getFullName(),
                    payload.getPullRequest().getId()
            );

            ObjectNode payloadNode = objectMapper.createObjectNode();
            ObjectNode contentNode = objectMapper.createObjectNode();
            contentNode.put("raw", comment);
            payloadNode.set("content", contentNode);

            HttpEntity<String> entity = new HttpEntity<>(
                    objectMapper.writeValueAsString(payloadNode), headers);

            restTemplate.exchange(commentUrl, HttpMethod.POST, entity, String.class);
            log.info("General comment posted successfully to PR #{}", payload.getPullRequest().getId());

        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (postComment): status={}, response={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
        } catch (Exception e) {
            log.error("Error posting general comment: {}", e.getMessage(), e);
        }
    }

    public void postInlineCommentToPullRequest(BitbucketPullRequestPayload payload, InlineComment inlineComment, String username) {
        try {
            if (!inlineComment.isValid()) {
                log.warn("Invalid inline comment: {}", inlineComment);
                return;
            }
            String accessToken = getFreshAccessToken(username);
            HttpHeaders headers = createAuthHeaders(accessToken);

            String commentUrl = String.format(
                    "%s/repositories/%s/pullrequests/%s/comments",
                    properties.getApiUrl(),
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
            HttpEntity<String> entity = new HttpEntity<>(
                    objectMapper.writeValueAsString(commentPayload), headers);

            ResponseEntity<String> response = restTemplate.exchange(
                    commentUrl, HttpMethod.POST, entity, String.class);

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

    public void postCommentToCommit(
            BitbucketPushPayload payload,
            String commitHash,
            String comment,
            String username) {

        try {
            String accessToken = getFreshAccessToken(username);
            HttpHeaders headers = createAuthHeaders(accessToken);

            String commentUrl = String.format(
                    "%s/repositories/%s/commit/%s/comments",
                    properties.getApiUrl(),
                    payload.getRepository().getFullName(),
                    commitHash
            );

            ObjectNode payloadNode = objectMapper.createObjectNode();
            ObjectNode contentNode = objectMapper.createObjectNode();
            contentNode.put("raw", comment);
            payloadNode.set("content", contentNode);

            HttpEntity<String> entity = new HttpEntity<>(
                    objectMapper.writeValueAsString(payloadNode), headers);

            restTemplate.exchange(commentUrl, HttpMethod.POST, entity, String.class);
            log.info("Comment posted successfully to commit {}", commitHash.substring(0, 7));

        } catch (HttpClientErrorException e) {
            log.error("Bitbucket API error (postCommentToCommit): status={}, response={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
        } catch (Exception e) {
            log.error("Error posting commit comment: {}", e.getMessage(), e);
        }
    }
    public List<FileData> getModifiedFilesForPR(String repoFullName, Long prId, String username) {
        try {
            String url = String.format(
                    "%s/repositories/%s/pullrequests/%d/diffstat",
                    properties.getApiUrl(),
                    repoFullName,
                    prId
            );

            String response = callBitbucketApi(url, username);
            return parseFilesFromDiffstat(response, repoFullName, username);

        } catch (Exception e) {
            log.error("Error fetching files for PR #{}: {}", prId, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch PR files", e);
        }
    }

    public List<FileData> getModifiedFilesForCommit(String repoFullName, String commitHash, String username) {
        try {
            String url = String.format(
                    "%s/repositories/%s/diffstat/%s",
                    properties.getApiUrl(),
                    repoFullName,
                    commitHash
            );

            String response = callBitbucketApi(url, username);
            return parseFilesFromDiffstat(response, repoFullName, username);

        } catch (Exception e) {
            log.error("Error fetching files for commit {}: {}", commitHash, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch commit files", e);
        }
    }

    public void postCommentToPR(String repoFullName, Long prId, String comment, String username) {
        try {
            String url = String.format(
                    "%s/repositories/%s/pullrequests/%d/comments",
                    properties.getApiUrl(),
                    repoFullName,
                    prId
            );

            Map<String, Object> body = Map.of("content", Map.of("raw", comment));
            callBitbucketApiPost(url, body, username);

        } catch (Exception e) {
            log.error("Error posting comment to PR #{}: {}", prId, e.getMessage(), e);
            throw new RuntimeException("Failed to post PR comment", e);
        }
    }

    public void postCommentToCommit(String repoFullName, String commitHash, String comment, String username) {
        try {
            String url = String.format(
                    "%s/repositories/%s/commit/%s/comments",
                    properties.getApiUrl(),
                    repoFullName,
                    commitHash
            );

            Map<String, Object> body = Map.of("content", Map.of("raw", comment));
            callBitbucketApiPost(url, body, username);

        } catch (Exception e) {
            log.error("Error posting comment to commit {}: {}", commitHash, e.getMessage(), e);
            throw new RuntimeException("Failed to post commit comment", e);
        }
    }

    public void postInlineCommentsToPR(String repoFullName, Long prId,
                                       List<InlineComment> comments, String username) {
        for (InlineComment comment : comments) {
            try {
                String url = String.format(
                        "%s/repositories/%s/pullrequests/%d/comments",
                        properties.getApiUrl(),
                        repoFullName,
                        prId
                );

                String normalizedPath = comment.path()
                        .trim()
                        .replaceAll("^/+", "")
                        .replaceAll("\\\\", "/");

                Map<String, Object> body = Map.of(
                        "content", Map.of("raw", comment.comment()),
                        "inline", Map.of(
                                "path", normalizedPath,
                                "to", comment.lineNumber()
                        )
                );

                callBitbucketApiPost(url, body, username);
                log.info("Posted inline comment to {}:{}", normalizedPath, comment.lineNumber());

            } catch (Exception e) {
                log.warn("Failed to post inline comment to {}: {}", comment.path(), e.getMessage());
            }
        }
    }


    private String callBitbucketApi(String url, String username) {
        try {
            String accessToken = getFreshAccessToken(username);
            HttpHeaders headers = createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            ResponseEntity<String> response = restTemplate.exchange(
                    url,
                    HttpMethod.GET,
                    request,
                    String.class
            );

            return response.getBody();
        } catch (Exception e) {
            log.error("Error calling Bitbucket API {}: {}", url, e.getMessage(), e);
            throw new RuntimeException("Bitbucket API call failed", e);
        }
    }

    private void callBitbucketApiPost(String url, Map<String, Object> body, String username) {
        try {
            String accessToken = getFreshAccessToken(username);
            HttpHeaders headers = createAuthHeaders(accessToken);

            String jsonBody = objectMapper.writeValueAsString(body);
            HttpEntity<String> request = new HttpEntity<>(jsonBody, headers);

            restTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    request,
                    String.class
            );

            log.debug("Successfully posted to Bitbucket API: {}", url);
        } catch (Exception e) {
            log.error("Error posting to Bitbucket API {}: {}", url, e.getMessage(), e);
            throw new RuntimeException("Bitbucket API POST failed", e);
        }
    }

    private List<FileData> parseFilesFromDiffstat(String response, String repoFullName, String username) {
        List<FileData> files = new ArrayList<>();

        try {
            JsonNode root = objectMapper.readTree(response);
            JsonNode values = root.path("values");

            if (!values.isArray()) {
                log.warn("No values array in diffstat response");
                return files;
            }

            String accessToken = getFreshAccessToken(username);
            HttpHeaders headers = createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            for (JsonNode value : values) {
                JsonNode newFile = value.path("new");

                if (newFile.isMissingNode() || newFile.isNull()) {
                    continue;
                }

                String path = newFile.path("path").asText(null);

                if (path == null || path.isBlank()) {
                    continue;
                }

                JsonNode links = newFile.path("links");
                String fileUrl = links.path("self").path("href").asText(null);

                if (fileUrl == null || fileUrl.isBlank()) {
                    log.warn("No self link for file: {}", path);
                    continue;
                }

                try {
                    ResponseEntity<String> contentResponse = restTemplate.exchange(
                            URI.create(fileUrl),
                            HttpMethod.GET,
                            request,
                            String.class
                    );

                    String content = contentResponse.getBody();
                    if (content != null && !content.isBlank()) {
                        files.add(new FileData(path, content));
                        log.debug("Downloaded file: {}", path);
                    }
                } catch (Exception e) {
                    log.warn("Could not download file {}: {}", path, e.getMessage());
                }
            }

            log.info("Parsed {} files from diffstat for {}", files.size(), repoFullName);

        } catch (Exception e) {
            log.error("Error parsing diffstat response: {}", e.getMessage(), e);
        }

        return filterRelevantFiles(files);
    }

}