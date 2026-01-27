package com.review.reviewservice.dto;

import com.review.reviewservice.model.entity.AiModel;

import java.util.List;

public record UserDto(
        Long id,
        String username,
        String name,
        String email,
        String avatar,
        boolean enabled,
        List<String> roles,
        AiModel preferredAiModel

) {

}