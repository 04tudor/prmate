package com.review.reviewservice.model.entity;

import com.review.reviewservice.constants.StringConstants;
import io.hypersistence.utils.hibernate.type.json.JsonType;
import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Entity
@Table(name = "repositories",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "full_name"}))
public class RepositoryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(nullable = false)
    private String uuid;

    private String name;

    @Column(length = 50)
    private String permission;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ai_model_id")
    private AiModel aiModel;

    @Type(JsonType.class)
    @Column(columnDefinition = "jsonb")
    private List<String> reviewAspects;

    @Column(name = "review_enabled")
    private boolean reviewEnabled = true;

    @Column(name = "last_synced_at")
    private LocalDateTime lastSyncedAt;

    @Column(name = "last_config_updated_at")
    private LocalDateTime lastConfigUpdatedAt;

    @OneToMany(mappedBy = "repository", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Feedback> feedbacks = new ArrayList<>();

    @Column(name = "push_review_enabled")
    private boolean pushReviewEnabled = true;

    @Column(name = "pr_review_enabled")
    private boolean prReviewEnabled = true;

    @Column(name = "inline_comments_enabled")
    private boolean inlineCommentsEnabled = true;

    @PrePersist
    public void prePersist() {
        if (reviewAspects == null || reviewAspects.isEmpty()) {
            reviewAspects = new ArrayList<>(StringConstants.DEFAULT_ASPECTS);
        }
    }
}