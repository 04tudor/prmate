package com.review.reviewservice.mapper;

import com.review.reviewservice.dto.SuggestionDto;
import com.review.reviewservice.model.entity.Suggestion;
import com.review.reviewservice.model.entity.SuggestionVote;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface SuggestionMapper {

    @Mapping(target = "authorUsername", source = "suggestion.user.username")
    @Mapping(target = "authorName", source = "suggestion.user.name")
    @Mapping(target = "authorAvatar", source = "suggestion.user.avatar")
    SuggestionDto toDto(
            Suggestion suggestion,
            boolean ownSuggestion,
            long likeCount,
            long dislikeCount,
            SuggestionVote.VoteType currentUserVote
    );
}