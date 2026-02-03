package com.review.reviewservice.service;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.mapper.FeedbackMapper;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.model.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;


@Service
@Transactional(readOnly = true)
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final UserRepository userRepository;
    private final FeedbackMapper feedbackMapper;

    public FeedbackService(
            FeedbackRepository feedbackRepository,
            UserRepository userRepository,
            FeedbackMapper feedbackMapper) {
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
        this.feedbackMapper=feedbackMapper;
    }



    public List<FeedbackDto> getByUser(String username) {
        return feedbackRepository.findByReviewedByUsername(username).stream()
                .map(feedbackMapper::toDto)
                .collect(Collectors.toList());
    }

    public Map<String, Object> getByUserPaginated(String username, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Feedback> feedbackPage = feedbackRepository.findByReviewedByUsername(username, pageable);

        List<FeedbackDto> feedbacks = feedbackPage.getContent().stream()
                .map(feedbackMapper::toDto)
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
                .filter(name -> name != null)
                .collect(Collectors.toSet());

        Set<String> authors = allFeedbacks.stream()
                .map(Feedback::getPrAuthorUsername)
                .filter(author -> author != null)
                .collect(Collectors.toSet());

        Map<String, Object> metadata = new HashMap<>();
        metadata.put("repositories", new ArrayList<>(repositories).stream().sorted().collect(Collectors.toList()));
        metadata.put("authors", new ArrayList<>(authors).stream().sorted().collect(Collectors.toList()));

        return metadata;
    }

    public List<FeedbackDto> getByRepositoryAndPrAuthor(String repoFullName, String prAuthorUsername) {
        return feedbackRepository.findByRepoFullNameAndPrAuthorUsername(repoFullName, prAuthorUsername)
                .stream()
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
            BigDecimal cost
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

        Feedback saved = feedbackRepository.save(feedback);
        return feedbackMapper.toDto(saved);
    }

}