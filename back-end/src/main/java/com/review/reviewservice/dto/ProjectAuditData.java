package com.review.reviewservice.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

/**
 * Contains all the data needed for a project audit analysis.
 * Instead of sending all file contents, we send structured metadata.
 */
@Data
@Builder
public class ProjectAuditData {

    private String projectTree;

    private String pomXml;
    private String packageJson;
    private String buildGradle;

    private List<ConfigFile> configFiles;

    private ProjectMetrics metrics;

    private String repoFullName;
    private String defaultBranch;
    private List<String> branches;

    @Data
    @Builder
    public static class ConfigFile {
        private String path;
        private String content;
    }

    @Data
    @Builder
    public static class ProjectMetrics {
        private int totalFiles;
        private int totalDirectories;
        private Map<String, Integer> filesByExtension;
        private Map<String, Integer> filesByDirectory;
        private long estimatedLinesOfCode;
        private List<String> detectedTechnologies;
        private List<String> detectedFrameworks;
    }

}

