package com.review.reviewservice.mapper;

import com.review.reviewservice.dto.RequestAuditDTO;
import com.review.reviewservice.dto.RequestAuditDetailDTO;
import com.review.reviewservice.model.entity.RequestAudit;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface RequestAuditMapper {

    @Mapping(target = "createdAt", source = "createdAt", dateFormat = "yyyy-MM-dd HH:mm:ss")
    @Mapping(target = "durationMs", expression = "java(entity.getDurationMs() + \" ms\")")
    @Mapping(target = "status", source = "status")
    RequestAuditDTO toDto(RequestAudit entity);

    @Mapping(target = "createdAt", source = "createdAt", dateFormat = "yyyy-MM-dd HH:mm:ss")
    RequestAuditDetailDTO toDetailDto(RequestAudit entity);
}