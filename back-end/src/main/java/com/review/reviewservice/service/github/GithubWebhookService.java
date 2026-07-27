package com.review.reviewservice.service.github;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.ReviewConstants;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.dto.bitbucket.InlineComment;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.client.OAuth2AuthorizeRequest;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientManager;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class GithubWebhookService {

    private static final String API_URL = "https://api.github.com";

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final OAuth2AuthorizedClientManager authorizedClientManager;

    public List<FileData> getModifiedFilesForPush(String repoFullName, String commitHash, String username) {
        String url = String.format("%s/repos/%s/commits/%s", API_URL, repoFullName, commitHash);
        JsonNode commitRoot = getJson(url, username);
        JsonNode filesNode = commitRoot.path("files");
        if (!filesNode.isArray()) {
            return List.of();
        }

        List<FileData> files = new ArrayList<>();
        for (JsonNode fileNode : filesNode) {
            String fileName = fileNode.path("filename").asText(null);
            if (fileName == null || !isRelevantFile(fileName)) {
                continue;
            }
            if (ReviewConstants.IGNORED_PATHS.stream().anyMatch(fileName::contains)) {
                continue;
            }

            String content = fetchFileContentAtRef(repoFullName, commitHash, fileName, username);
            if (content == null || content.isBlank() || content.length() > ReviewConstants.MAX_FILE_SIZE_BYTES) {
                continue;
            }

            files.add(new FileData(fileName, content));
            if (files.size() >= ReviewConstants.MAX_FILES_FOR_REVIEW) {
                break;
            }
        }

        return files;
    }

    public List<FileData> getModifiedFilesForPullRequest(String repoFullName, Long prId, String username, String headSha) {
        List<FileData> files = new ArrayList<>();

        for (int page = 1; page <= 20; page++) {
            String url = String.format("%s/repos/%s/pulls/%d/files?per_page=100&page=%d", API_URL, repoFullName, prId, page);
            JsonNode root = getJson(url, username);
            if (!root.isArray() || root.isEmpty()) {
                break;
            }

            for (JsonNode fileNode : root) {
                String fileName = fileNode.path("filename").asText(null);
                if (fileName == null || !isRelevantFile(fileName)) {
                    continue;
                }
                if (ReviewConstants.IGNORED_PATHS.stream().anyMatch(fileName::contains)) {
                    continue;
                }

                String content = fetchFileContentAtRef(repoFullName, headSha, fileName, username);
                if (content == null || content.isBlank() || content.length() > ReviewConstants.MAX_FILE_SIZE_BYTES) {
                    continue;
                }

                FileData fileData = new FileData(fileName, content);
                String patch = fileNode.path("patch").asText("");
                if (!patch.isBlank()) {
                    fileData.setFileLineToDiffLine(parseGitHubPatchMappings(patch));
                }

                files.add(fileData);
                if (files.size() >= ReviewConstants.MAX_FILES_FOR_REVIEW) {
                    return files;
                }
            }

            if (root.size() < 100) {
                break;
            }
        }

        return files;
    }

    public String getPullRequestHeadSha(String repoFullName, Long prId, String username) {
        String url = String.format("%s/repos/%s/pulls/%d", API_URL, repoFullName, prId);
        JsonNode root = getJson(url, username);
        return root.path("head").path("sha").asText();
    }

    public void postCommentToPullRequest(String repoFullName, Long prId, String comment, String username) {
        String url = String.format("%s/repos/%s/issues/%d/comments", API_URL, repoFullName, prId);
        postJson(url, username, Map.of("body", comment));
    }

    public boolean postInlineCommentToPullRequest(String repoFullName, Long prId, String headSha, InlineComment inlineComment, String username) {
        if (inlineComment == null || !inlineComment.isValid()) {
            return false;
        }

        String normalizedPath = inlineComment.path().trim().replaceFirst("^/+", "").replace('\\', '/');
        String url = String.format("%s/repos/%s/pulls/%d/comments", API_URL, repoFullName, prId);

        Map<String, Object> body = new HashMap<>();
        body.put("body", inlineComment.comment());
        body.put("commit_id", headSha);
        body.put("path", normalizedPath);
        body.put("line", inlineComment.lineNumber());
        body.put("side", "RIGHT");

        try {
            postJson(url, username, body);
            return true;
        } catch (Exception e) {
            log.warn("Failed to post inline comment to {}:{} - {}",
                    inlineComment.path(), inlineComment.lineNumber(), e.getMessage());
            return false;
        }
    }


    public void postCommentToCommit(String repoFullName, String commitHash, String comment, String username) {
        String url = String.format("%s/repos/%s/commits/%s/comments", API_URL, repoFullName, commitHash);
        postJson(url, username, Map.of("body", comment));
    }

    public boolean postInlineCommentToCommit(String repoFullName, String commitHash, InlineComment inlineComment, String username) {
        if (inlineComment == null || !inlineComment.isValid()) {
            return false;
        }

        String normalizedPath = inlineComment.path().trim().replaceFirst("^/+", "").replace('\\', '/');
        String url = String.format("%s/repos/%s/commits/%s/comments", API_URL, repoFullName, commitHash);

        Map<String, Object> body = new HashMap<>();
        body.put("body", inlineComment.comment());
        body.put("path", normalizedPath);
        body.put("line", inlineComment.lineNumber());
        body.put("position", 1);

        try {
            postJson(url, username, body);
            return true;
        } catch (Exception e) {
            log.warn("Failed to post inline comment to commit {} at {}:{} - {}",
                    commitHash.substring(0, Math.min(commitHash.length(), 7)), inlineComment.path(), inlineComment.lineNumber(), e.getMessage());
            return false;
        }
    }

    private String fetchFileContentAtRef(String repoFullName, String ref, String path, String username) {
        String url = String.format("%s/repos/%s/contents/%s?ref=%s", API_URL, repoFullName, encodePath(path), encode(ref));
        JsonNode root = getJson(url, username);

        String encoding = root.path("encoding").asText("");
        String encodedContent = root.path("content").asText("");
        if ("base64".equalsIgnoreCase(encoding) && !encodedContent.isBlank()) {
            byte[] decoded = java.util.Base64.getMimeDecoder().decode(encodedContent);
            return new String(decoded, StandardCharsets.UTF_8);
        }

        String downloadUrl = root.path("download_url").asText(null);
        if (downloadUrl == null || downloadUrl.isBlank()) {
            return null;
        }

        HttpEntity<Void> request = new HttpEntity<>(createAuthHeaders(username));
        ResponseEntity<String> response = restTemplate.exchange(URI.create(downloadUrl), HttpMethod.GET, request, String.class);
        return response.getBody();
    }

    private Map<Integer, Integer> parseGitHubPatchMappings(String patch) {
        Map<Integer, Integer> mapping = new HashMap<>();
        String[] lines = patch.split("\\n");
        int newFileLineNumber = 0;

        java.util.regex.Pattern hunkPattern = java.util.regex.Pattern.compile("@@ -\\d+(?:,\\d+)? \\+(\\d+)(?:,\\d+)? @@");

        for (String line : lines) {
            if (line.startsWith("@@")) {
                java.util.regex.Matcher matcher = hunkPattern.matcher(line);
                if (matcher.find()) {
                    newFileLineNumber = Integer.parseInt(matcher.group(1)) - 1;
                }
                continue;
            }

            if (line.startsWith("+")) {
                newFileLineNumber++;
                mapping.put(newFileLineNumber, newFileLineNumber);
            } else if (line.startsWith(" ")) {
                newFileLineNumber++;
                mapping.put(newFileLineNumber, newFileLineNumber);
            }
        }

        return mapping;
    }

    private boolean isRelevantFile(String filePath) {
        boolean hasRelevantExtension = ReviewConstants.RELEVANT_CODE_EXTENSIONS.stream()
                .anyMatch(ext -> filePath.toLowerCase().endsWith(ext));

        boolean isIgnoredFile = ReviewConstants.IGNORED_FILE_NAMES.stream()
                .anyMatch(filePath::contains);

        return hasRelevantExtension && !isIgnoredFile;
    }

    private JsonNode getJson(String url, String username) {
        String response = getString(url, username);
        try {
            return objectMapper.readTree(response);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to parse GitHub response", e);
        }
    }

    private String getString(String url, String username) {
        HttpEntity<Void> request = new HttpEntity<>(createAuthHeaders(username));
        ResponseEntity<String> response = restTemplate.exchange(URI.create(url), HttpMethod.GET, request, String.class);
        return response.getBody() == null ? "" : response.getBody();
    }

    private void postJson(String url, String username, Map<String, Object> body) {
        try {
            String jsonBody = objectMapper.writeValueAsString(body);
            HttpEntity<String> request = new HttpEntity<>(jsonBody, createAuthHeaders(username));
            restTemplate.exchange(URI.create(url), HttpMethod.POST, request, String.class);
        } catch (Exception e) {
            throw new RuntimeException("GitHub API POST failed", e);
        }
    }

    private HttpHeaders createAuthHeaders(String username) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(getFreshAccessToken(username));
        headers.setAccept(List.of(MediaType.parseMediaType("application/vnd.github+json")));
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-GitHub-Api-Version", "2022-11-28");
        return headers;
    }

    private String getFreshAccessToken(String username) {
        OAuth2AuthorizeRequest authorizeRequest = OAuth2AuthorizeRequest
                .withClientRegistrationId("github-login")
                .principal(username)
                .build();

        OAuth2AuthorizedClient authorizedClient = authorizedClientManager.authorize(authorizeRequest);

        if (authorizedClient == null || authorizedClient.getAccessToken() == null) {
            throw new IllegalStateException("No valid GitHub token for user: " + username);
        }

        return authorizedClient.getAccessToken().getTokenValue();
    }

    private String encodePath(String path) {
        return List.of(path.split("/")).stream()
                .map(this::encode)
                .collect(Collectors.joining("/"));
    }

    private String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}

