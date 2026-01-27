package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RepositoryRepository extends JpaRepository<RepositoryEntity, Long> {

    Optional<RepositoryEntity> findByFullNameAndUser(String fullName, User user);

    List<RepositoryEntity> findAllByUser(User user);

    Page<RepositoryEntity> findAllByUser(User user, Pageable pageable);


    List<RepositoryEntity> findAllByUserAndReviewEnabledTrue(User user);



}
