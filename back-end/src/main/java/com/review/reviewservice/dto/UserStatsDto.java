package com.review.reviewservice.dto;

import java.time.LocalDateTime;

public record UserStatsDto(
        int totalReviews,
        double avgCommentLength,
        int distinctRepos,
        LocalDateTime lastFeedbackAt,
        double avgRate
) {}
