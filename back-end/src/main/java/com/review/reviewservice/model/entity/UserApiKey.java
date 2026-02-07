package com.review.reviewservice.model.entity;


import jakarta.persistence.*;
import lombok.*;

@Getter
@Setter
@Entity
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "user_api_keys", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"user_id", "provider"})
})
public class UserApiKey {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private AiProvider provider;

    @Column(nullable = false, length = 500)
    private String apiKey;

    @Column(nullable = false)
    private boolean active = true;

    public enum AiProvider {
        CHATGPT,
        ANTHROPIC,
        GEMINI
    }
}