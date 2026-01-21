package com.review.reviewservice.model.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "feedback")
public class Feedback {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "repo_full_name", nullable = false)
    private String repoFullName;    // nou

    @Column(name = "pr_id", nullable = false)
    private long prId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String comment;

    @Column(nullable = false)
    private String model;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "pr_author_uuid", length = 100)
    private String prAuthorUuid;

    @Column(name = "pr_author_username", length = 100)
    private String prAuthorUsername;

    @Column(name = "reviewed_by_username", length = 100)
    private String reviewedByUsername;     // username-ul admin-ului care furnizează config AI

    @Column(name = "rate", nullable = false)
    private int rate;
}
