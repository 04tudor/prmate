package com.review.reviewservice.mapper;

import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.model.entity.Feedback;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface FeedbackMapper {

    @Mapping(target = "repository", source = "repository")
    @Mapping(target = "containsCritical", expression = "java(com.review.reviewservice.util.FeedbackCriticalDetector.containsCritical(entity.getComment()))")
    FeedbackDto toDto(Feedback entity);
}