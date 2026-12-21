package com.review.reviewservice.dto;

import com.review.reviewservice.model.entity.UserApiKey.AiProvider;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record SaveApiKeyRequest(
        @NotNull(message = "Provider is required")
        AiProvider provider,

        @NotBlank(message = "API key is required")
        String apiKey
) {}