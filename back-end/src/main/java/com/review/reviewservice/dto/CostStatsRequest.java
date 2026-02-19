package com.review.reviewservice.dto;

import java.time.LocalDate;

public record CostStatsRequest(
        String username,
        LocalDate startDate,
        LocalDate endDate,
        String model,
        FeedbackStatus status,
        FeedbackType feedbackType,
        String repoFullName
) {}