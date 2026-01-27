package com.review.reviewservice.dto;

import java.time.LocalDateTime;

public record FeedbackDto(
        Long id,
        RepositoryDetailsDto repository,
        Long prId,
        String comment,
        String model,
        LocalDateTime createdAt,
        String prAuthorUuid,
        String prAuthorUsername,
        String reviewedByUsername,
        int rate
) {
}