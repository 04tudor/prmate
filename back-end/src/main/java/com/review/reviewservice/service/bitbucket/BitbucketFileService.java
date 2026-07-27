package com.review.reviewservice.service.bitbucket;

import com.fasterxml.jackson.databind.JsonNode;
import com.review.reviewservice.constants.ReviewConstants;
import com.review.reviewservice.dto.bitbucket.FileData;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 *  file fetching, filtering, and content select from Bitbucket.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketFileService {

    private final BitbucketApiClient apiClient;

    public List<FileData> getModifiedFilesForPR(String repoFullName, Long prId, String username) {
        try {
            log.info("Fetching modified files for PR #{} in {}", prId, repoFullName);

            String diffUrl = String.format(
                    "%s/repositories/%s/pullrequests/%d/diff",
                    apiClient.getApiUrl(),
                    repoFullName,
                    prId
            );

            String diff = apiClient.get(diffUrl, username);

            Map<String, Map<Integer, Integer>> fileMappings = parseDiffLineMappings(diff);

            String diffstatUrl = String.format(
                    "%s/repositories/%s/pullrequests/%d/diffstat",
                    apiClient.getApiUrl(),
                    repoFullName,
                    prId
            );

            String response = apiClient.get(diffstatUrl, username);
            List<FileData> files = parseFilesFromDiffstat(response, repoFullName, username);

            for (FileData file : files) {
                String normalizedPath = normalizePath(file.getPath());
                Map<Integer, Integer> mapping = fileMappings.get(normalizedPath);

                if (mapping != null && !mapping.isEmpty()) {
                    file.setFileLineToDiffLine(mapping);
                } else {
                }
            }

            return files;

        } catch (Exception e) {
            log.error("Error fetching files for PR #{}: {}", prId, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch PR files", e);
        }
    }

    /**
     * Parse the diff to create mapping between file line numbers and diff-commentable lines.
     *
     * Bitbucket inline comments can only be placed on lines that appear in the diff.
     * The "to" field in the API refers to the line number in the NEW file version.
     *
     * This method tracks:
     * - Which lines in the new file version are commentable (appear in diff)
     * - The actual new-file line numbers for those lines
     *
     * EEEEXAMPLEE :
     * diff --git a/src/File.java b/src/File.java
     * --- a/src/File.java
     * +++ b/src/File.java
     * @@ -10,5 +12,8 @@ class Example {
     *  context line          <- new file line 12, commentable
     * -removed line          <- not in new file, not commentable
     * +added line            <- new file line 13, commentable
     *  context line          <- new file line 14, commentable
     * +new line              <- new file line 15, commentable
     */
    private Map<String, Map<Integer, Integer>> parseDiffLineMappings(String diff) {
        Map<String, Map<Integer, Integer>> result = new HashMap<>();

        if (diff == null || diff.isEmpty()) {
            log.warn("Empty diff provided");
            return result;
        }

        String[] lines = diff.split("\n");
        String currentFile = null;
        int newFileLineNumber = 0;
        Map<Integer, Integer> currentMapping = null;
        Set<Integer> commentableLines = new HashSet<>();

        for (int i = 0; i < lines.length; i++) {
            String line = lines[i];

            if (line.startsWith("+++ b/")) {
                if (currentFile != null && !currentMapping.isEmpty()) {
                    result.put(currentFile, currentMapping);
                }

                currentFile = normalizePath(line.substring(6));
                currentMapping = new HashMap<>();
                commentableLines = new HashSet<>();
                newFileLineNumber = 0;
                continue;
            }

            if (line.startsWith("@@")) {
                Pattern pattern = Pattern.compile("@@ -\\d+(?:,\\d+)? \\+(\\d+)(?:,\\d+)? @@");
                Matcher matcher = pattern.matcher(line);
                if (matcher.find()) {
                    newFileLineNumber = Integer.parseInt(matcher.group(1)) - 1;
                    log.trace("Hunk starting at new file line {}", newFileLineNumber + 1);
                }
                continue;
            }

            if (line.startsWith("diff --git") ||
                    line.startsWith("--- a/") ||
                    line.startsWith("index ") ||
                    line.startsWith("Binary files") ||
                    line.startsWith("\\ No newline")) {
                continue;
            }

            if (currentMapping != null && newFileLineNumber >= 0) {
                if (line.startsWith("+")) {
                    newFileLineNumber++;
                    currentMapping.put(newFileLineNumber, newFileLineNumber);
                    commentableLines.add(newFileLineNumber);

                } else if (line.startsWith("-")) {
                    // Removed line - does NOT exist in new file
                    // Cannot comment on this line using "to" field
                    // Skip without incrementing newFileLineNumber

                } else if (line.startsWith(" ") || line.length() == 0) {
                    newFileLineNumber++;
                    currentMapping.put(newFileLineNumber, newFileLineNumber);
                    commentableLines.add(newFileLineNumber);
                }
            }
        }

        if (currentFile != null && !currentMapping.isEmpty()) {
            result.put(currentFile, currentMapping);
        }

        return result;
    }

    public List<FileData> getModifiedFilesForCommit(String repoFullName, String commitHash, String username) {
        try {
            String url = String.format(
                    "%s/repositories/%s/diffstat/%s",
                    apiClient.getApiUrl(),
                    repoFullName,
                    commitHash
            );

            String response = apiClient.get(url, username);
            return parseFilesFromDiffstat(response, repoFullName, username);

        } catch (Exception e) {
            log.error("Error fetching files for commit {}: {}", commitHash, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch commit files", e);
        }
    }

    public List<FileData> getAllRepositoryFiles(String repoFullName, String branch,
                                                String username, String defaultBranch) {
        List<FileData> allFiles = new ArrayList<>();

        try {
            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            String targetRef = (branch == null || branch.isBlank()) ? defaultBranch : branch;

            fetchDirectoryContents(repoFullName, targetRef, "", allFiles, request, username);


        } catch (Exception e) {
            log.error("Error fetching repository files for {}: {}", repoFullName, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch repository files", e);
        }

        return filterRelevantFiles(allFiles).stream()
                .collect(Collectors.toList());
    }

    public List<FileData> getAllRepositoryFilesForProjectAnalysis(String repoFullName, String branch,
                                                                  String username, String defaultBranch) {
        List<FileData> allFiles = new ArrayList<>();

        try {
            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            String targetRef = (branch == null || branch.isBlank()) ? defaultBranch : branch;

            fetchDirectoryContents(repoFullName, targetRef, "", allFiles, request, username);

        } catch (Exception e) {
            log.error("Error fetching repository files for {}: {}", repoFullName, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch repository files", e);
        }

        return filterRelevantFilesWithoutLimit(allFiles);
    }

    public String fetchFileContent(String repoFullName, String ref, String filePath, String username) {
        String accessToken = apiClient.getFreshAccessToken(username);
        HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        String url = BitbucketUrlUtils.buildSrcUrl(apiClient.getApiUrl(), repoFullName, ref, filePath);

        ResponseEntity<String> response = apiClient.exchange(
                BitbucketUrlUtils.toUri(url), HttpMethod.GET, request);

        return response.getBody();
    }

    public String fetchFileContentSafe(String repoFullName, String ref, String path, String username) {
        try {
            return fetchFileContent(repoFullName, ref, path, username);
        } catch (Exception e) {
            log.debug("File not found: {}", path);
            return null;
        }
    }

    private List<FileData> parseFilesFromDiffstat(String response, String repoFullName, String username) {
        List<FileData> files = new ArrayList<>();

        try {
            JsonNode root = apiClient.parseJson(response);
            JsonNode values = root.path("values");

            if (!values.isArray()) {
                log.warn("No values array in diffstat response");
                return files;
            }

            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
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
                    ResponseEntity<String> contentResponse = apiClient.exchange(
                            BitbucketUrlUtils.toUri(fileUrl),
                            HttpMethod.GET,
                            request,
                            String.class
                    );

                    String content = contentResponse.getBody();
                    if (content != null && !content.isBlank()) {
                        files.add(new FileData(path, content));
                    }
                } catch (Exception e) {
                    log.warn("Could not download file {}: {}", path, e.getMessage());
                }
            }


        } catch (Exception e) {
            log.error("Error parsing diffstat response: {}", e.getMessage(), e);
        }

        return filterRelevantFiles(files);
    }

    private void fetchDirectoryContents(String repoFullName, String ref, String path,
                                        List<FileData> allFiles, HttpEntity<Void> request, String username) {
        try {
            String url = BitbucketUrlUtils.buildSrcUrl(apiClient.getApiUrl(), repoFullName, ref, path);

            while (url != null) {
                ResponseEntity<String> response = apiClient.exchange(
                        BitbucketUrlUtils.toUri(url), HttpMethod.GET, request);

                JsonNode root = apiClient.parseJson(response.getBody());
                JsonNode values = root.path("values");

                if (values.isArray()) {
                    for (JsonNode item : values) {
                        String itemPath = item.path("path").asText();
                        String type = item.path("type").asText();

                        if (ReviewConstants.IGNORED_PATHS.stream().anyMatch(itemPath::contains)) {
                            continue;
                        }

                        if ("commit_directory".equals(type)) {
                            fetchDirectoryContents(repoFullName, ref, itemPath, allFiles, request, username);
                        } else if ("commit_file".equals(type)) {
                            if (isRelevantFile(itemPath)) {
                                try {
                                    String fileContent = fetchFileContent(repoFullName, ref, itemPath, username);
                                    if (fileContent != null && !fileContent.isBlank()
                                            && fileContent.length() <= ReviewConstants.MAX_FILE_SIZE_BYTES) {
                                        allFiles.add(new FileData(itemPath, fileContent));
                                    }
                                } catch (Exception e) {
                                    log.warn("Could not fetch file {}: {}", itemPath, e.getMessage());
                                }
                            }
                        }
                    }
                }

                url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
            }
        } catch (Exception e) {
            log.warn("Error fetching directory {}: {}", path, e.getMessage());
        }
    }

    List<FileData> filterRelevantFiles(List<FileData> allFiles) {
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

    List<FileData> filterRelevantFilesWithoutLimit(List<FileData> allFiles) {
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
                .collect(Collectors.toList());
    }

    private boolean isRelevantFile(String filePath) {
        boolean hasRelevantExtension = ReviewConstants.RELEVANT_CODE_EXTENSIONS.stream()
                .anyMatch(ext -> filePath.toLowerCase().endsWith(ext));

        boolean isIgnoredFile = ReviewConstants.IGNORED_FILE_NAMES.stream()
                .anyMatch(filePath::contains);

        return hasRelevantExtension && !isIgnoredFile;
    }

    private String normalizePath(String path) {
        if (path == null) {
            return "";
        }
        return path.trim()
                .replaceAll("^/+", "")
                .replaceAll("\\\\", "/");
    }
}
