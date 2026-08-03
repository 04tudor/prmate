package com.review.reviewservice.mapper;

import com.review.reviewservice.dto.FeedbackSummaryDto;
import com.review.reviewservice.model.entity.Feedback;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface FeedbackSummaryMapper {
    @Mapping(target = "repoFullName", source = "repoFullName")
    @Mapping(target = "containsCritical", expression = "java(com.review.reviewservice.util.FeedbackCriticalDetector.containsCritical(entity.getComment()))")
    FeedbackSummaryDto toSummaryDto(Feedback entity);
}