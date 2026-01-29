package com.review.reviewservice.dto;

import jakarta.validation.constraints.NotBlank;

public record CreatePromptRequest(
        @NotBlank(message = "Prompt key cannot be blank")
        String promptKey,

        @NotBlank(message = "Prompt template cannot be blank")
        String promptTemplate,

        String description,

        Boolean isActive
) {}