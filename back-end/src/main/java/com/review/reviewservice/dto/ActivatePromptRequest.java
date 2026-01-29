package com.review.reviewservice.dto;

import jakarta.validation.constraints.NotNull;

public record ActivatePromptRequest(
        @NotNull(message = "ID cannot be null")
        Long id
) {}