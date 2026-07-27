package com.review.reviewservice.service;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.dto.FeedbackSummaryDto;
import com.review.reviewservice.dto.FeedbackType;
import com.review.reviewservice.mapper.FeedbackMapper;
import com.review.reviewservice.mapper.FeedbackSummaryMapper;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.model.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class FeedbackService {

    public FeedbackDto getFeedbackById(Long id, String currentUsername) {
        Feedback feedback = feedbackRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + id));
        if (!currentUsername.equals(feedback.getReviewedByUsername())) {
            throw new IllegalArgumentException("Not authorized to view this feedback");
        }
        return feedbackMapper.toDto(feedback);
    }

    private final FeedbackRepository feedbackRepository;
    private final UserRepository userRepository;
    private final FeedbackMapper feedbackMapper;
    private final FeedbackSummaryMapper feedbackSummaryMapper;

    public FeedbackService(
            FeedbackRepository feedbackRepository,
            UserRepository userRepository,
            FeedbackMapper feedbackMapper,
            FeedbackSummaryMapper feedbackSummaryMapper) {
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
        this.feedbackMapper = feedbackMapper;
        this.feedbackSummaryMapper = feedbackSummaryMapper;
    }


    public Map<String, Object> getByUserPaginated(
            String username,
            String userUuid,
            int page,
            int size,
            String repository,
            String author,
            String type,
            Long prId) {

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));

        Specification<Feedback> spec = (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            Predicate isReviewer = criteriaBuilder.equal(root.get("reviewedByUsername"), username);
            if (userUuid != null && !userUuid.isBlank()) {
                Predicate isAuthor = criteriaBuilder.equal(root.get("prAuthorUuid"), userUuid);
                predicates.add(criteriaBuilder.or(isReviewer, isAuthor));
            } else {
                predicates.add(isReviewer);
            }

            if (repository != null && !repository.equals("all Repositories")) {
                predicates.add(criteriaBuilder.equal(root.get("repository").get("fullName"), repository));
            }

            if (author != null && !author.isEmpty()) {
                predicates.add(criteriaBuilder.equal(root.get("prAuthorUsername"), author));
            }

            if (type != null && !type.equals("all")) {
                if (type.equals("pr")) {
                    predicates.add(criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PR_REVIEW));
                } else if (type.equals("push")) {
                    predicates.add(criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PUSH_REVIEW));
                } else if (type.equals("project")) {
                    predicates.add(criteriaBuilder.or(
                            criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PROJECT_ANALYSIS),
                            criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PROJECT_AUDIT)
                    ));
                } else if (type.equals("project-analysis")) {
                    predicates.add(criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PROJECT_ANALYSIS));
                } else if (type.equals("project-audit")) {
                    predicates.add(criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PROJECT_AUDIT));
                } else if (type.equals("pr-and-push")) {
                    predicates.add(criteriaBuilder.or(
                            criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PR_REVIEW),
                            criteriaBuilder.equal(root.get("feedbackType"), FeedbackType.PUSH_REVIEW)
                    ));
                }
            }

            if (prId != null) {
                predicates.add(criteriaBuilder.equal(root.get("prId"), prId));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };

        Page<Feedback> feedbackPage = feedbackRepository.findAll(spec, pageable);


        List<FeedbackSummaryDto> feedbacks = feedbackPage.getContent().stream()
                .map(feedbackSummaryMapper::toSummaryDto)
                .collect(Collectors.toList());

        Map<String, Object> response = new HashMap<>();
        response.put("feedbacks", feedbacks);
        response.put("currentPage", feedbackPage.getNumber());
        response.put("totalPages", feedbackPage.getTotalPages());
        response.put("totalElements", feedbackPage.getTotalElements());
        response.put("hasNext", feedbackPage.hasNext());
        response.put("hasPrevious", feedbackPage.hasPrevious());

        return response;
    }


    public Map<String, Object> getFeedbacksMetadata(String username) {
        List<Feedback> allFeedbacks = feedbackRepository.findByReviewedByUsername(username);

        Set<String> repositories = allFeedbacks.stream()
                .map(f -> f.getRepository() != null ? f.getRepository().getFullName() : null)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Set<String> authors = allFeedbacks.stream()
                .map(Feedback::getPrAuthorUsername)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<String, Object> metadata = new HashMap<>();
        metadata.put("repositories", new ArrayList<>(repositories).stream().sorted().collect(Collectors.toList()));
        metadata.put("authors", new ArrayList<>(authors).stream().sorted().collect(Collectors.toList()));

        return metadata;
    }

    public List<FeedbackDto> getByRepositoryAndPrAuthor(String repoFullName, String currentUsername) {
        User currentUser = userRepository.findByUsername(currentUsername)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.USER_NOT_FOUND + currentUsername));

        List<Feedback> feedbacks = feedbackRepository.findByRepoFullNameAndPrAuthorUsername(repoFullName, currentUsername);

        if (!feedbacks.isEmpty()) {
            Feedback sampleFeedback = feedbacks.get(0);
            if (sampleFeedback.getRepository() != null &&
                !sampleFeedback.getRepository().getUser().equals(currentUser)) {
                throw new IllegalArgumentException("Not authorized to view feedbacks for this repository");
            }
        }

        return feedbacks.stream()
                .map(feedbackMapper::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public void deleteById(Long feedbackId, String currentUsername) {
        User currentUser = userRepository.findByUsername(currentUsername)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.USER_NOT_FOUND));

        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.FEEDBACK_NOT_FOUND + feedbackId));

        if (!feedback.getRepository().getUser().equals(currentUser)) {
            throw new IllegalArgumentException("Not authorized to delete this feedback");
        }

        feedbackRepository.delete(feedback);
    }
    public boolean existsCompletedFeedback(Long prId, String repoFullName, String username) {
        return feedbackRepository.existsByPrIdAndRepoFullNameAndReviewedByUsernameAndStatus(
                prId, repoFullName, username, FeedbackStatus.COMPLETED
        );
    }

    public void deleteFailedFeedback(Long prId, String repoFullName, String username) {
        feedbackRepository.deleteByPrIdAndRepoFullNameAndReviewedByUsernameAndStatus(
                prId, repoFullName, username, FeedbackStatus.FAILED);
    }
    @Transactional
    public void updateFeedbackAsFailed(Long feedbackId, String errorMessage) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        feedback.setComment(errorMessage);
        feedback.setStatus(FeedbackStatus.FAILED);
        feedbackRepository.save(feedback);
    }

    @Transactional
    public void saveWithStatus(Long prId, RepositoryEntity repository, String comment,
                               String model, String authorUuid, String authorDisplayName,
                               String username, int rate, String commitHash,
                               BigDecimal cost, FeedbackStatus status, Integer countInlineComments) {
        Feedback entity = new Feedback();
        entity.setPrId(prId);
        entity.setRepository(repository);
        entity.setComment(comment);
        entity.setModel(model);
        entity.setPrAuthorUuid(authorUuid);
        entity.setPrAuthorUsername(authorDisplayName);
        entity.setReviewedByUsername(username);
        entity.setRate(rate);
        entity.setCommitHash(commitHash);
        entity.setCost(cost);
        entity.setStatus(status);
        entity.setCountInlineComments(countInlineComments != null ? countInlineComments : 0);

        feedbackRepository.save(entity);
    }

    @Transactional
    public FeedbackDto save(
            Long prId,
            RepositoryEntity repository,
            String comment,
            String model,
            String prAuthorUuid,
            String prAuthorUsername,
            String reviewedByUsername,
            int rate,
            String commitHash,
            BigDecimal cost,
            Integer countInlineComments
    ) {
        Feedback feedback = new Feedback();
        feedback.setRepository(repository);
        feedback.setPrId(prId);
        feedback.setCommitHash(commitHash);
        feedback.setRepoFullName(repository.getFullName());
        feedback.setComment(comment);
        feedback.setModel(model);
        feedback.setPrAuthorUuid(prAuthorUuid);
        feedback.setPrAuthorUsername(prAuthorUsername);
        feedback.setReviewedByUsername(reviewedByUsername);
        feedback.setRate(rate);
        feedback.setCost(cost);
        feedback.setStatus(FeedbackStatus.COMPLETED);
        feedback.setFeedbackType(commitHash != null && !commitHash.isBlank()
                ? FeedbackType.PUSH_REVIEW
                : FeedbackType.PR_REVIEW);
        feedback.setCountInlineComments(countInlineComments != null ? countInlineComments : 0);

        Feedback saved = feedbackRepository.save(feedback);
        return feedbackMapper.toDto(saved);
    }

}