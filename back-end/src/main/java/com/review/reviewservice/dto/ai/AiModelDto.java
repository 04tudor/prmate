package com.review.reviewservice.dto.ai;

public record AiModelDto(
        Long id,
        String ai,
        String model,
        String label
) {

}
