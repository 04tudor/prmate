    package com.review.reviewservice.model.entity;

    import jakarta.persistence.*;
    import lombok.Getter;
    import lombok.Setter;

    import java.time.LocalDateTime;
    import java.util.HashSet;
    import java.util.Set;

    @Getter
    @Setter
    @Entity
    @Table(name = "suggestions")
    public class Suggestion {

        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;

        @ManyToOne(fetch = FetchType.LAZY)
        @JoinColumn(name = "user_id", nullable = false)
        private User user;

        @Column(nullable = false)
        private String title;

        @Column(nullable = false, columnDefinition = "TEXT")
        private String content;

        @Column(name = "created_at", nullable = false, updatable = false)
        private LocalDateTime createdAt;

        @OneToMany(mappedBy = "suggestion", cascade = CascadeType.ALL, orphanRemoval = true)
        private Set<SuggestionVote> votes = new HashSet<>();

        public long getLikeCount() {
            return votes.stream()
                    .filter(v -> v.getVoteType() == SuggestionVote.VoteType.LIKE)
                    .count();
        }

        public long getDislikeCount() {
            return votes.stream()
                    .filter(v -> v.getVoteType() == SuggestionVote.VoteType.DISLIKE)
                    .count();
        }

        @PrePersist
        public void prePersist() {
            if (createdAt == null) {
                createdAt = LocalDateTime.now();
            }
        }
    }
