package com.review.reviewservice.mapper;

import com.review.reviewservice.dto.RepositoryConfigDto;
import com.review.reviewservice.dto.RepositoryDto;
import com.review.reviewservice.dto.RepositoryDetailsDto;
import com.review.reviewservice.dto.ai.AiModelDto;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.RepositoryEntity;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;


@Mapper(
        componentModel = "spring",
        nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface RepositoryMapper {

    default AiModelDto toAiModelDto(AiModel aiModel) {
        if (aiModel == null) {
            return null;
        }
        return new AiModelDto(
                aiModel.getId(),
                aiModel.getAi(),
                aiModel.getModel(),
                aiModel.getLabel()
        );
    }

    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "aiModelDto", source = "aiModel")
    RepositoryDto toDto(RepositoryEntity entity);



    RepositoryDetailsDto toDetailsDto(RepositoryEntity entity);



    RepositoryConfigDto toConfigDto(RepositoryEntity entity);



    @Mapping(target = "id", ignore = true)
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "uuid", ignore = true)
    @Mapping(target = "fullName", ignore = true)
    @Mapping(target = "name", ignore = true)
    @Mapping(target = "lastSyncedAt", ignore = true)
    @Mapping(target = "lastConfigUpdatedAt", ignore = true)
    @Mapping(target = "feedbacks", ignore = true)
    @Mapping(target = "aiModel", ignore = true)
    void updateFromConfigDto(RepositoryConfigDto dto, @MappingTarget RepositoryEntity entity);



    @Mapping(target = "id", ignore = true)
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "uuid", ignore = true)
    @Mapping(target = "fullName", ignore = true)
    @Mapping(target = "name", ignore = true)
    @Mapping(target = "permission", ignore = true)
    @Mapping(target = "lastSyncedAt", ignore = true)
    @Mapping(target = "lastConfigUpdatedAt", ignore = true)
    @Mapping(target = "feedbacks", ignore = true)
    RepositoryEntity toEntity(RepositoryConfigDto dto);

}