package com.review.reviewservice.service.scm;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.ReviewConstants;
import com.review.reviewservice.dto.ProjectAuditData;
import com.review.reviewservice.dto.RepositoryPermissionDto;
import com.review.reviewservice.dto.TreeCollector;
import com.review.reviewservice.dto.bitbucket.FileData;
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
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class GithubSourceControlService implements SourceControlService {

    private static final String API_URL = "https://api.github.com";

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final OAuth2AuthorizedClientManager authorizedClientManager;

    @Override
    public List<RepositoryPermissionDto> getUserRepositoryPermissions(String username) {
        List<RepositoryPermissionDto> repos = new ArrayList<>();

        for (int page = 1; page <= 20; page++) {
            String url = API_URL + "/user/repos?per_page=100&page=" + page + "&sort=updated&affiliation=owner,collaborator,organization_member";
            JsonNode root = getJson(url, username);

            if (!root.isArray() || root.isEmpty()) {
                break;
            }

            for (JsonNode repoNode : root) {
                repos.add(new RepositoryPermissionDto(
                        repoNode.path("full_name").asText(),
                        repoNode.path("id").asText(),
                        repoNode.path("name").asText(),
                        resolvePermission(repoNode.path("permissions"))
                ));
            }

            if (root.size() < 100) {
                break;
            }
        }

        return repos;
    }

    @Override
    public List<String> getRepositoryBranches(String repoFullName, String username) {
        List<String> branches = new ArrayList<>();

        for (int page = 1; page <= 20; page++) {
            String url = API_URL + "/repos/" + repoFullName + "/branches?per_page=100&page=" + page;
            JsonNode root = getJson(url, username);

            if (!root.isArray() || root.isEmpty()) {
                break;
            }

            for (JsonNode branchNode : root) {
                String branchName = branchNode.path("name").asText(null);
                if (branchName != null && !branchName.isBlank()) {
                    branches.add(branchName);
                }
            }

            if (root.size() < 100) {
                break;
            }
        }

        return branches;
    }

    @Override
    public List<FileData> getAllRepositoryFiles(String repoFullName, String branch, String username) {
        String targetBranch = resolveTargetBranch(repoFullName, branch, username);
        JsonNode treeRoot = getJson(API_URL + "/repos/" + repoFullName + "/git/trees/" + encodeQueryValue(targetBranch) + "?recursive=1", username);
        JsonNode tree = treeRoot.path("tree");

        if (!tree.isArray()) {
            return List.of();
        }

        List<FileData> files = new ArrayList<>();
        for (JsonNode item : tree) {
            if (!"blob".equals(item.path("type").asText())) {
                continue;
            }

            String path = item.path("path").asText(null);
            if (path == null || !isRelevantFile(path)) {
                continue;
            }

            if (ReviewConstants.IGNORED_PATHS.stream().anyMatch(path::contains)) {
                continue;
            }

            try {
                String content = fetchFileContent(repoFullName, targetBranch, path, username);
                if (content != null && !content.isBlank() && content.length() <= ReviewConstants.MAX_FILE_SIZE_BYTES) {
                    files.add(new FileData(path, content));
                }
            } catch (Exception e) {
                log.debug("Could not fetch GitHub file {}: {}", path, e.getMessage());
            }

        }

        return files;
    }

    @Override
    public List<FileData> getAllRepositoryFilesForProjectAnalysis(String repoFullName, String branch, String username) {
        return getAllRepositoryFiles(repoFullName, branch, username);
    }

    @Override
    public ProjectAuditData collectProjectAuditData(String repoFullName, String branch, String username) {
        String targetBranch = resolveTargetBranch(repoFullName, branch, username);
        JsonNode treeRoot = getJson(API_URL + "/repos/" + repoFullName + "/git/trees/" + encodeQueryValue(targetBranch) + "?recursive=1", username);
        JsonNode tree = treeRoot.path("tree");

        TreeCollector collector = new TreeCollector();
        if (tree.isArray()) {
            for (JsonNode item : tree) {
                String type = item.path("type").asText();
                String path = item.path("path").asText(null);
                if (path == null || ReviewConstants.IGNORED_PATHS.stream().anyMatch(path::contains)) {
                    continue;
                }

                if ("tree".equals(type)) {
                    collector.addDirectory(path);
                } else if ("blob".equals(type)) {
                    collector.addFile(path, item.path("size").asLong(0));
                }
            }
        }

        String pomXml = fetchFileContentSafe(repoFullName, targetBranch, "pom.xml", username);
        String packageJson = fetchFileContentSafe(repoFullName, targetBranch, "package.json", username);
        String buildGradle = fetchFileContentSafe(repoFullName, targetBranch, "build.gradle", username);

        if (pomXml == null) {
            pomXml = fetchFileContentSafe(repoFullName, targetBranch, "back-end/pom.xml", username);
        }
        if (packageJson == null) {
            packageJson = fetchFileContentSafe(repoFullName, targetBranch, "front-end/package.json", username);
        }

        List<ProjectAuditData.ConfigFile> configFiles = collectConfigFiles(repoFullName, targetBranch, collector.getAllPaths(), username);

        ProjectAuditData.ProjectMetrics metrics = buildMetrics(collector, pomXml, packageJson, buildGradle);

        List<String> branches = List.of();
        try {
            branches = getRepositoryBranches(repoFullName, username);
        } catch (Exception e) {
            log.warn("Could not fetch GitHub branches for {}: {}", repoFullName, e.getMessage());
        }

        return ProjectAuditData.builder()
                .repoFullName(repoFullName)
                .defaultBranch(targetBranch)
                .branches(branches)
                .projectTree(collector.buildTreeString())
                .pomXml(pomXml)
                .packageJson(packageJson)
                .buildGradle(buildGradle)
                .configFiles(configFiles)
                .metrics(metrics)
                .build();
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

    private HttpHeaders createAuthHeaders(String username) {
        String accessToken = getFreshAccessToken(username);

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);
        headers.setAccept(List.of(MediaType.parseMediaType("application/vnd.github+json")));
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

    private String resolvePermission(JsonNode permissionsNode) {
        if (permissionsNode.path("admin").asBoolean(false)) {
            return "admin";
        }
        if (permissionsNode.path("maintain").asBoolean(false)) {
            return "maintain";
        }
        if (permissionsNode.path("push").asBoolean(false)) {
            return "write";
        }
        if (permissionsNode.path("triage").asBoolean(false) || permissionsNode.path("pull").asBoolean(false)) {
            return "read";
        }
        return "unknown";
    }

    private String resolveTargetBranch(String repoFullName, String branch, String username) {
        if (branch != null && !branch.isBlank()) {
            return branch.trim();
        }

        JsonNode repoNode = getJson(API_URL + "/repos/" + repoFullName, username);
        String defaultBranch = repoNode.path("default_branch").asText(null);
        return (defaultBranch == null || defaultBranch.isBlank()) ? "main" : defaultBranch;
    }

    private String fetchFileContentSafe(String repoFullName, String ref, String filePath, String username) {
        try {
            return fetchFileContent(repoFullName, ref, filePath, username);
        } catch (Exception e) {
            return null;
        }
    }

    private String fetchFileContent(String repoFullName, String ref, String filePath, String username) {
        String encodedPath = encodePath(filePath);
        String url = API_URL + "/repos/" + repoFullName + "/contents/" + encodedPath + "?ref=" + encodeQueryValue(ref);
        JsonNode node = getJson(url, username);

        String encoding = node.path("encoding").asText("");
        String encodedContent = node.path("content").asText("");
        if ("base64".equalsIgnoreCase(encoding) && !encodedContent.isBlank()) {
            byte[] decoded = Base64.getMimeDecoder().decode(encodedContent);
            return new String(decoded, StandardCharsets.UTF_8);
        }

        String downloadUrl = node.path("download_url").asText(null);
        if (downloadUrl != null && !downloadUrl.isBlank()) {
            HttpEntity<Void> request = new HttpEntity<>(createAuthHeaders(username));
            ResponseEntity<String> response = restTemplate.exchange(URI.create(downloadUrl), HttpMethod.GET, request, String.class);
            return response.getBody();
        }

        return null;
    }

    private List<ProjectAuditData.ConfigFile> collectConfigFiles(String repoFullName, String ref, List<String> allPaths, String username) {
        List<ProjectAuditData.ConfigFile> configs = new ArrayList<>();

        for (String path : allPaths) {
            String fileName = path.contains("/") ? path.substring(path.lastIndexOf("/") + 1) : path;
            boolean isConfig = ReviewConstants.CONFIG_PATTERNS.stream()
                    .anyMatch(pattern -> fileName.toLowerCase().contains(pattern.toLowerCase()));
            boolean inConfigDir = path.contains("/resources/") || path.contains("/config/");
            boolean isYamlOrProperties = fileName.endsWith(".yml") || fileName.endsWith(".yaml")
                    || fileName.endsWith(".properties") || fileName.endsWith(".xml");

            if (!isConfig && !(inConfigDir && isYamlOrProperties)) {
                continue;
            }

            try {
                String content = fetchFileContent(repoFullName, ref, path, username);
                if (content != null && content.length() < 50000) {
                    configs.add(ProjectAuditData.ConfigFile.builder()
                            .path(path)
                            .content(content)
                            .build());
                }
            } catch (Exception e) {
                log.debug("Could not fetch config file {}: {}", path, e.getMessage());
            }
        }

        return configs;
    }

    private ProjectAuditData.ProjectMetrics buildMetrics(TreeCollector collector, String pomXml, String packageJson, String buildGradle) {
        List<String> technologies = new ArrayList<>();
        List<String> frameworks = new ArrayList<>();

        if (pomXml != null) {
            technologies.add("Java/Maven");
            if (pomXml.contains("spring-boot")) frameworks.add("Spring Boot");
            if (pomXml.contains("spring-security")) frameworks.add("Spring Security");
            if (pomXml.contains("spring-data")) frameworks.add("Spring Data");
            if (pomXml.contains("lombok")) frameworks.add("Lombok");
            if (pomXml.contains("liquibase")) frameworks.add("Liquibase");
            if (pomXml.contains("postgresql")) technologies.add("PostgreSQL");
            if (pomXml.contains("mysql")) technologies.add("MySQL");
            if (pomXml.contains("mongodb")) technologies.add("MongoDB");
        }

        if (buildGradle != null) {
            technologies.add("Java/Gradle");
            if (buildGradle.contains("spring")) frameworks.add("Spring");
        }

        if (packageJson != null) {
            technologies.add("Node.js/NPM");
            if (packageJson.contains("react")) frameworks.add("React");
            if (packageJson.contains("vue")) frameworks.add("Vue.js");
            if (packageJson.contains("angular")) frameworks.add("Angular");
            if (packageJson.contains("next")) frameworks.add("Next.js");
            if (packageJson.contains("express")) frameworks.add("Express.js");
            if (packageJson.contains("tailwind")) frameworks.add("Tailwind CSS");
            if (packageJson.contains("typescript")) technologies.add("TypeScript");
        }

        Map<String, Integer> extCounts = collector.getFilesByExtension();
        if (extCounts.containsKey(".java")) technologies.add("Java");
        if (extCounts.containsKey(".py")) technologies.add("Python");
        if (extCounts.containsKey(".go")) technologies.add("Go");
        if (extCounts.containsKey(".rs")) technologies.add("Rust");
        if (extCounts.containsKey(".ts") || extCounts.containsKey(".tsx")) technologies.add("TypeScript");
        if (extCounts.containsKey(".jsx") || extCounts.containsKey(".js")) technologies.add("JavaScript");

        return ProjectAuditData.ProjectMetrics.builder()
                .totalFiles(collector.getTotalFiles())
                .totalDirectories(collector.getTotalDirectories())
                .filesByExtension(extCounts)
                .filesByDirectory(collector.getFilesByTopDirectory())
                .estimatedLinesOfCode(collector.getEstimatedLoc())
                .detectedTechnologies(technologies.stream().distinct().collect(Collectors.toList()))
                .detectedFrameworks(frameworks.stream().distinct().collect(Collectors.toList()))
                .build();
    }

    private boolean isRelevantFile(String filePath) {
        boolean hasRelevantExtension = ReviewConstants.RELEVANT_CODE_EXTENSIONS.stream()
                .anyMatch(ext -> filePath.toLowerCase().endsWith(ext));

        boolean isIgnoredFile = ReviewConstants.IGNORED_FILE_NAMES.stream()
                .anyMatch(filePath::contains);

        return hasRelevantExtension && !isIgnoredFile;
    }

    private String encodeQueryValue(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private String encodePath(String path) {
        return List.of(path.split("/")).stream()
                .map(segment -> URLEncoder.encode(segment, StandardCharsets.UTF_8))
                .collect(Collectors.joining("/"));
    }
}

