package com.review.reviewservice.service.bitbucket;

import com.fasterxml.jackson.databind.JsonNode;
import com.review.reviewservice.constants.ReviewConstants;
import com.review.reviewservice.dto.ProjectAuditData;
import com.review.reviewservice.dto.TreeCollector;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * audit and analysis.
 * Collects project structure, dependencies, config files, and metrics.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketAnalyzeService {

    private final BitbucketApiClient apiClient;
    private final BitbucketRepositoryService repositoryService;
    private final BitbucketFileService fileService;

    public ProjectAuditData collectProjectAuditData(
            String repoFullName, String branch, String username) {

        String targetRef = (branch == null || branch.isBlank())
                ? repositoryService.getDefaultBranch(repoFullName, username) : branch;

        log.info("Collecting audit data for {} at ref {}", repoFullName, targetRef);

        TreeCollector treeCollector = new TreeCollector();
        collectTreeStructure(repoFullName, targetRef, "", treeCollector, username);

        String pomXml = fileService.fetchFileContentSafe(repoFullName, targetRef, "pom.xml", username);
        String packageJson = fileService.fetchFileContentSafe(repoFullName, targetRef, "package.json", username);
        String buildGradle = fileService.fetchFileContentSafe(repoFullName, targetRef, "build.gradle", username);

        if (pomXml == null) {
            pomXml = fileService.fetchFileContentSafe(repoFullName, targetRef, "back-end/pom.xml", username);
        }
        if (packageJson == null) {
            packageJson = fileService.fetchFileContentSafe(repoFullName, targetRef, "front-end/package.json", username);
        }

        List<ProjectAuditData.ConfigFile> configFiles =
                collectConfigFiles(repoFullName, targetRef, treeCollector.getAllPaths(), username);

        ProjectAuditData.ProjectMetrics metrics =
                buildMetrics(treeCollector, pomXml, packageJson, buildGradle);

        List<String> branches = new ArrayList<>();
        try {
            branches = repositoryService.getRepositoryBranches(repoFullName, username);
        } catch (Exception e) {
            log.warn("Could not fetch branches: {}", e.getMessage());
        }

        return ProjectAuditData.builder()
                .repoFullName(repoFullName)
                .defaultBranch(targetRef)
                .branches(branches)
                .projectTree(treeCollector.buildTreeString())
                .pomXml(pomXml)
                .packageJson(packageJson)
                .buildGradle(buildGradle)
                .configFiles(configFiles)
                .metrics(metrics)
                .build();
    }

    private void collectTreeStructure(String repoFullName, String ref, String path,
                                      TreeCollector collector, String username) {
        try {
            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            String url = String.format("%s/repositories/%s/src/%s/%s",
                    apiClient.getApiUrl(), repoFullName, ref, path);

            while (url != null) {
                ResponseEntity<String> response = apiClient.exchange(
                        URI.create(url), HttpMethod.GET, request);

                JsonNode root = apiClient.parseJson(response.getBody());
                JsonNode values = root.path("values");

                if (values.isArray()) {
                    for (JsonNode item : values) {
                        String itemPath = item.path("path").asText();
                        String type = item.path("type").asText();
                        long size = item.path("size").asLong(0);

                        if (ReviewConstants.IGNORED_PATHS.stream().anyMatch(itemPath::contains)) {
                            continue;
                        }

                        if ("commit_directory".equals(type)) {
                            collector.addDirectory(itemPath);
                            collectTreeStructure(repoFullName, ref, itemPath, collector, username);
                        } else if ("commit_file".equals(type)) {
                            collector.addFile(itemPath, size);
                        }
                    }
                }

                url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
            }
        } catch (Exception e) {
            log.warn("Error collecting tree for path {}: {}", path, e.getMessage());
        }
    }

    private List<ProjectAuditData.ConfigFile> collectConfigFiles(
            String repoFullName, String ref, List<String> allPaths, String username) {

        List<ProjectAuditData.ConfigFile> configs = new ArrayList<>();
        List<String> configPatterns = ReviewConstants.CONFIG_PATTERNS;

        for (String path : allPaths) {
            String fileName = path.contains("/") ? path.substring(path.lastIndexOf("/") + 1) : path;

            boolean isConfig = configPatterns.stream()
                    .anyMatch(pattern -> fileName.toLowerCase().contains(pattern.toLowerCase()));

            boolean inConfigDir = path.contains("/resources/") || path.contains("/config/");
            boolean isYamlOrProperties = fileName.endsWith(".yml") || fileName.endsWith(".yaml")
                    || fileName.endsWith(".properties") || fileName.endsWith(".xml");

            if (isConfig || (inConfigDir && isYamlOrProperties)) {
                try {
                    String content = fileService.fetchFileContent(repoFullName, ref, path, username);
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
        }

        return configs;
    }

    private ProjectAuditData.ProjectMetrics buildMetrics(
            TreeCollector collector, String pomXml, String packageJson, String buildGradle) {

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
}