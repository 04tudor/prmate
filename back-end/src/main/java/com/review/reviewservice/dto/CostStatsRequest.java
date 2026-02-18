package com.review.reviewservice.dto;

import java.time.LocalDate;

public record CostStatsRequest(
        String username,
        LocalDate date,
        String model,
        FeedbackStatus status,
        FeedbackType feedbackType,
        String repoFullName
) {}