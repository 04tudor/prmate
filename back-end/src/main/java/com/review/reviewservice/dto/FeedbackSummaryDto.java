package com.review.reviewservice.dto;

import java.time.LocalDateTime;

public record FeedbackSummaryDto(
    Long id,
    String repoFullName,
    Long prId,
    String commitHash,
    String model,
    LocalDateTime createdAt,
    String prAuthorUsername,
    String reviewedByUsername,
    int rate,
    FeedbackStatus status,
    FeedbackType feedbackType,
    Integer countInlineComments,
    boolean containsCritical
) {}