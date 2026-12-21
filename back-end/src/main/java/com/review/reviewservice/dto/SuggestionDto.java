package com.review.reviewservice.dto;

import com.review.reviewservice.model.entity.SuggestionVote;

import java.time.LocalDateTime;

public record SuggestionDto(
        Long id,
        String title,
        String content,
        LocalDateTime createdAt,
        String authorUsername,
        String authorName,
        String authorAvatar,
        boolean ownSuggestion,
        long likeCount,
        long dislikeCount,
        SuggestionVote.VoteType currentUserVote
) {
}