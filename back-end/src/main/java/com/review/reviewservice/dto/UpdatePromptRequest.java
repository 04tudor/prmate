package com.review.reviewservice.dto;

import jakarta.validation.constraints.NotBlank;

public record UpdatePromptRequest(
        @NotBlank(message = "Prompt template cannot be blank")
        String promptTemplate,
        String description,
        Boolean isActive
) {}