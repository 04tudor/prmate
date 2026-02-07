package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.UserApiKey;
import com.review.reviewservice.model.entity.UserApiKey.AiProvider;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserApiKeyRepository extends JpaRepository<UserApiKey, Long> {

    Optional<UserApiKey> findByUserAndProvider(User user, AiProvider provider);

    Optional<UserApiKey> findByUserAndProviderAndActiveTrue(User user, AiProvider provider);
}