package com.review.reviewservice.dto;


import com.review.reviewservice.model.entity.AiModel;
import java.time.LocalDateTime;
import java.util.List;

public record RepositoryDto(
        Long id,
        String fullName,
        String uuid,
        String name,
        String permission,
        Long userId,
        AiModel aiModel,
        List<String> reviewAspects,
        boolean reviewEnabled,
        LocalDateTime lastSyncedAt,
        LocalDateTime lastConfigUpdatedAt
) {


}
