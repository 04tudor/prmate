package com.review.reviewservice.model.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(name = "ai_prompts")
@EntityListeners(AuditingEntityListener.class)
@Data
public class AiPrompt {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String promptKey; // "chat_system_prompt" sau "review_system_prompt"

    @Column(columnDefinition = "TEXT", nullable = false)
    private String promptTemplate;

    @Column(nullable = false)
    private String description;

    @Column(nullable = false)
    private Boolean isActive = false;

    @CreatedDate
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    private LocalDateTime updatedAt;
}