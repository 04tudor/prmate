package com.review.reviewservice.model.repository;

import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface FeedbackRepository extends JpaRepository<Feedback, Long>, JpaSpecificationExecutor<Feedback> {

    boolean existsByPrIdAndRepoFullNameAndReviewedByUsernameAndStatus(Long prId, String repoFullName, String reviewedByUsername, FeedbackStatus status);

    void deleteByPrIdAndRepoFullNameAndReviewedByUsernameAndStatus(Long prId, String repoFullName, String reviewedByUsername, FeedbackStatus status);

    List<Feedback> findByPrId(Long prId);

    List<Feedback> findByRepoFullName(String repoFullName);

    List<Feedback> findByPrAuthorUsername(String prAuthorUsername);

    List<Feedback> findByRepoFullNameAndReviewedByUsername(String repoFullName, String reviewedByUsername);

    List<Feedback> findByReviewedByUsername(String reviewedByUsername);

    Page<Feedback> findByReviewedByUsername(String username, Pageable pageable);

    List<Feedback> findByRepoFullNameAndPrAuthorUsername(String repoFullName,String prAuthorUsername );

    void deleteAllByRepository(RepositoryEntity repository);

    int countByReviewedByUsername(String reviewedByUsername);

    @Query("SELECT AVG(LENGTH(f.comment)) FROM Feedback f WHERE f.reviewedByUsername = :username")
    Double findAvgCommentLengthByReviewedByUsername(@Param("username") String username);

    @Query("SELECT COUNT(DISTINCT f.repoFullName) FROM Feedback f WHERE f.reviewedByUsername = :username")
    int countDistinctReposByReviewedByUsername(@Param("username") String username);

    @Query("SELECT MAX(f.createdAt) FROM Feedback f WHERE f.reviewedByUsername = :username")
    LocalDateTime findLastFeedbackAtByReviewedByUsername(@Param("username") String username);

    @Query("SELECT AVG(f.rate) FROM Feedback f WHERE f.reviewedByUsername = :username")
    Double findAvgRateByReviewedByUsername(@Param("username") String username);


    @Query("SELECT DISTINCT f.repoFullName FROM Feedback f WHERE f.reviewedByUsername = :username")
    List<String> findDistinctRepoFullNamesByReviewedByUsername(@Param("username") String username);


}
