package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    Optional<User> findByGithubUuid(String githubUuid);
    Optional<User> findByBitbucketUuid(String bitbucketUuid);
    Optional<User> findByEmail(String email);
}
