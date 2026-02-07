package com.review.reviewservice.dto;


import com.review.reviewservice.model.entity.UserApiKey.AiProvider;

public record UserApiKeyDto(
        Long id,
        AiProvider provider,
        String apiKey,
        boolean active
) {

}