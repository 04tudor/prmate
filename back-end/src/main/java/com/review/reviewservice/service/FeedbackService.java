package com.review.reviewservice.service;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.mapper.FeedbackMapper;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.model.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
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


    public List<FeedbackDto> getAllFeedbacks() {
        return feedbackRepository.findAll().stream()
                .map(feedbackMapper::toDto)
                .collect(Collectors.toList());
    }

    public List<FeedbackDto> getByUser(String username) {
        return feedbackRepository.findByReviewedByUsername(username).stream()
                .map(feedbackMapper::toDto)
                .collect(Collectors.toList());
    }

    public List<FeedbackDto> getByRepository(String repoFullName) {
        return feedbackRepository.findByRepoFullName(repoFullName).stream()
                .map(feedbackMapper::toDto)
                .collect(Collectors.toList());
    }

    public List<FeedbackDto> getByRepositoryAndReviewedByUsername(String repoFullName,String username) {
        return feedbackRepository.findByRepoFullNameAndReviewedByUsername(repoFullName,username).stream()
                .map(feedbackMapper::toDto)
                .collect(Collectors.toList());
    }

    public List<FeedbackDto> getByPrAuthorUsername(String prAuthorUsername) {
        return feedbackRepository.findByPrAuthorUsername(prAuthorUsername).stream()
                .map(feedbackMapper::toDto)
                .collect(Collectors.toList());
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
            int rate
    ) {
        Feedback feedback = new Feedback();
        feedback.setRepository(repository);
        feedback.setPrId(prId);
        feedback.setRepoFullName(repository.getFullName());
        feedback.setComment(comment);
        feedback.setModel(model);
        feedback.setPrAuthorUuid(prAuthorUuid);
        feedback.setPrAuthorUsername(prAuthorUsername);
        feedback.setReviewedByUsername(reviewedByUsername);
        feedback.setRate(rate);

        Feedback saved = feedbackRepository.save(feedback);
        return feedbackMapper.toDto(saved);
    }

}