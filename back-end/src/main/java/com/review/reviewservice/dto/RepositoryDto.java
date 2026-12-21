package com.review.reviewservice.dto;


import com.review.reviewservice.dto.ai.AiModelDto;
import java.time.LocalDateTime;
import java.util.List;

public record RepositoryDto(
        Long id,
        String fullName,
        String uuid,
        String name,
        String permission,
        Long userId,
        AiModelDto aiModelDto,
        List<String> reviewAspects,
        boolean reviewEnabled,
        boolean pushReviewEnabled,
        boolean prReviewEnabled,
        boolean inlineCommentsEnabled,
        LocalDateTime lastSyncedAt,
        LocalDateTime lastConfigUpdatedAt
) {


}
