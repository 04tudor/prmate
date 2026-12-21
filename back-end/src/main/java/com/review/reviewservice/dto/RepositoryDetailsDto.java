package com.review.reviewservice.dto;



import java.time.LocalDateTime;

public record RepositoryDetailsDto(
        Long id,
        String fullName,
        String name,
        String permission,
        boolean reviewEnabled,
        boolean inlineCommentsEnabled,
        LocalDateTime lastSyncedAt
    ) {

}
