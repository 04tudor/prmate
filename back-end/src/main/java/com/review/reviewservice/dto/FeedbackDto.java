package com.review.reviewservice.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record FeedbackDto(
        Long id,
        RepositoryDetailsDto repository,
        Long prId,
        String commitHash,
        String comment,
        String model,
        LocalDateTime createdAt,
        String prAuthorUuid,
        String prAuthorUsername,
        String reviewedByUsername,
        int rate,
        BigDecimal cost,
        FeedbackStatus status,
        FeedbackType feedbackType,
        Integer countInlineComments,
        boolean containsCritical
) {
}