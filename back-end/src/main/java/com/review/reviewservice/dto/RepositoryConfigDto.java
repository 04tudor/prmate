package com.review.reviewservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.review.reviewservice.dto.ai.AiModelDto;
import com.review.reviewservice.model.entity.AiModel;

import java.util.List;
@JsonInclude(JsonInclude.Include.NON_NULL)
public record RepositoryConfigDto(
        AiModel aiModel,
        AiModelDto aiModelDto,
        List<String> reviewAspects,
        Boolean reviewEnabled,
        Boolean pushReviewEnabled,
        Boolean prReviewEnabled,
        Boolean inlineCommentsEnabled
) {

    public String requestedAi() {
        if (aiModelDto != null && aiModelDto.ai() != null) {
            return aiModelDto.ai();
        }
        return aiModel != null ? aiModel.getAi() : null;
    }

    public String requestedModel() {
        if (aiModelDto != null && aiModelDto.model() != null) {
            return aiModelDto.model();
        }
        return aiModel != null ? aiModel.getModel() : null;
    }


}