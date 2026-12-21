package com.review.reviewservice.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CostStatsDto(
        String username,
        BigDecimal totalCost,
        Long feedbackCount,
        LocalDate startDate,
        LocalDate endDate,
        String model,
        FeedbackStatus status,
        FeedbackType feedbackType,
        String repoFullName
) {}