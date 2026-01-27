package com.review.reviewservice.mapper;

import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.model.entity.Feedback;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface FeedbackMapper {

    @Mapping(target = "repository", source = "repository")
    FeedbackDto toDto(Feedback entity);
}