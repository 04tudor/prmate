package com.review.reviewservice.dto;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class AiPromptDto {
    private Long id;
    private String promptKey;
    private String promptTemplate;
    private String description;
    private Boolean isActive;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}