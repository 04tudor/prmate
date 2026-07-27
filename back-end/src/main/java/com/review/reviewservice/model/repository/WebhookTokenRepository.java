package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.WebhookToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface WebhookTokenRepository extends JpaRepository<WebhookToken, Long> {
    Optional<WebhookToken> findByUserAndActiveTrue(User user);
    @Query("""
            SELECT wt
            FROM WebhookToken wt
            WHERE wt.token = :token
              AND wt.active = true
              AND (wt.expiresAt IS NULL OR wt.expiresAt > :now)
            """)
    Optional<WebhookToken> findByTokenAndActiveTrue(String token, LocalDateTime now);
    List<WebhookToken> findAllByUserAndActiveFalse(User user);
    List<WebhookToken> findAllByUser(User user);
    Optional<WebhookToken> findByUserAndToken(User user, String token);
}