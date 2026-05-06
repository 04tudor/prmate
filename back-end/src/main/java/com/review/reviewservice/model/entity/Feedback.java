package com.review.reviewservice.model.entity;

import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.dto.FeedbackType;
import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "feedback")
public class Feedback {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "repository_id", nullable = false)
    private RepositoryEntity repository;

    @Column(name = "repo_full_name", nullable = false)
    private String repoFullName;

    @Column(name = "pr_id", nullable = true)
    private Long prId;

    @Column(name = "commit_hash", length = 40, nullable = true)
    private String commitHash;

    @Column(name = "branch", length = 255, nullable = true)
    private String branch;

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
    private String reviewedByUsername;

    @Column(nullable = false)
    private int rate;

    @Column(name = "cost", precision = 10, scale = 6)
    private BigDecimal cost;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private FeedbackStatus status = FeedbackStatus.PROCESSING;

    @Enumerated(EnumType.STRING)
    @Column(name = "feedback_type", nullable = false, length = 20)
    private FeedbackType feedbackType = FeedbackType.PR_REVIEW;

    @Column(name = "count_inline_comments")
    private Integer countInlineComments = 0;

    @PrePersist
    public void prePersist() {
        if (repoFullName == null && repository != null) {
            this.repoFullName = repository.getFullName();
        }
    }

}