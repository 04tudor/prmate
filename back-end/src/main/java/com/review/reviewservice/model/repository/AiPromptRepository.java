package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.AiPrompt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AiPromptRepository extends JpaRepository<AiPrompt, Long> {

    Optional<AiPrompt> findByPromptKeyAndIsActiveTrue(String promptKey);

    List<AiPrompt> findByPromptKeyOrderByCreatedAtDesc(String promptKey);

    @Modifying
    @Query("UPDATE AiPrompt p SET p.isActive = false WHERE p.promptKey = :promptKey")
    void deactivateAllByPromptKey(@Param("promptKey") String promptKey);

    boolean existsByPromptKeyAndIsActiveTrue(String promptKey);
}