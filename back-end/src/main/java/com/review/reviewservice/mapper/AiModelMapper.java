package com.review.reviewservice.mapper;


import com.review.reviewservice.dto.ai.AiModelDto;
import com.review.reviewservice.model.entity.AiModel;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface AiModelMapper {

    AiModelDto toDto(AiModel entity);

    AiModel toEntity(AiModelDto dto);
}