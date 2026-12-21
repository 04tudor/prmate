package com.review.reviewservice.dto;

public record RepoAnalysisContext(
        Long repoId,
        String repoFullName,
        String aiType,
        String modelName,
        Long feedbackId
) {}
