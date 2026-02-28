package com.review.reviewservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.review.reviewservice.model.entity.AiModel;

import java.util.List;
@JsonInclude(JsonInclude.Include.NON_NULL)
public record RepositoryConfigDto(
        AiModel aiModel,
        List<String> reviewAspects,
        Boolean reviewEnabled,
        Boolean pushReviewEnabled,
        Boolean prReviewEnabled
) {


}