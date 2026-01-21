package com.review.reviewservice.service;

import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.model.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class FeedbackService {
    private final FeedbackRepository feedbackRepository;
    private final UserRepository userRepository;

    @Autowired
    public FeedbackService(FeedbackRepository feedbackRepository, UserRepository userRepository) {
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
    }

    public List<FeedbackDto> getAllFeedbacks() {
        return feedbackRepository.findAll().stream()
                .map(this::toDto)
                .toList();
    }
    public List<FeedbackDto> getByUser(String username) {
        return feedbackRepository.findByReviewedByUsername(username).stream()
                .map(this::toDto)
                .toList();
    }
    public List<FeedbackDto> getByRepository(String repoFullName) {
        return feedbackRepository.findByRepoFullName(repoFullName).stream()
                .map(this::toDto)
                .toList();
    }

    public List<FeedbackDto> getByPrAuthorUsername(String prAuthorUsername) {
        return feedbackRepository.findByPrAuthorUsername(prAuthorUsername).stream()
                .map(this::toDto)
                .toList();
    }
    public List<FeedbackDto> getByRepositoryAndPrAuthor(String repoFullName, String prAuthorUsername) {
        return feedbackRepository.findByRepoFullNameAndPrAuthorUsername(repoFullName, prAuthorUsername)
                .stream()
                .map(this::toDto)
                .toList();
    }

    public List<FeedbackDto> getByPr(Long prId) {
        return feedbackRepository.findByPrId(prId).stream()
                .map(this::toDto)
                .toList();
    }

    public void deleteById(Long id) {
        Optional<Feedback> existing = feedbackRepository.findById(id);
        if (existing.isPresent()) {
            feedbackRepository.deleteById(id);
        } else {
            throw new IllegalArgumentException("Feedback not found: " + id);
        }
    }

    public FeedbackDto save(
            Long prId,
            String repoFullName,
            String comment,
            String model,
            String prAuthorUuid,
            String prAuthorUsername,
            String reviewedByUsername,
            int rate
    ) {
        Feedback feedback = new Feedback();
        feedback.setPrId(prId);
        feedback.setRepoFullName(repoFullName);
        feedback.setComment(comment);
        feedback.setModel(model);
        feedback.setPrAuthorUuid(prAuthorUuid);
        feedback.setPrAuthorUsername(prAuthorUsername);
        feedback.setReviewedByUsername(reviewedByUsername);
        feedback.setRate(rate);
        return toDto(feedbackRepository.save(feedback));
    }

    private FeedbackDto toDto(Feedback f) {
        return new FeedbackDto(
                f.getId(),
                f.getRepoFullName(),
                f.getPrId(),
                f.getComment(),
                f.getModel(),
                f.getCreatedAt(),
                f.getPrAuthorUuid(),
                f.getPrAuthorUsername(),
                f.getReviewedByUsername(),
                f.getRate()
        );
    }
}
