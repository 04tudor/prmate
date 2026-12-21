package com.review.reviewservice.dto;

public record RepositoryPermissionDto(
        String fullName,
        String uuid,
        String name,
        String permission
) {}