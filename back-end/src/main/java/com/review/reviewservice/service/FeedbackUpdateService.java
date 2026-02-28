package com.review.reviewservice.service;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.dto.FeedbackType;
import com.review.reviewservice.dto.RepoAnalysisContext;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.repository.FeedbackRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Slf4j
@Service
@RequiredArgsConstructor
public class FeedbackUpdateService {

    private final FeedbackRepository feedbackRepository;
    private final RepositoryService repositoryService;

    @Transactional
    public void markCompleted(Long feedbackId, String comment, int score, BigDecimal cost) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));
        feedback.setComment(comment);
        feedback.setRate(score);
        feedback.setCost(cost);
        feedback.setStatus(FeedbackStatus.COMPLETED);
        feedbackRepository.save(feedback);
        log.info("Feedback {} COMPLETED, score={}, cost=${}", feedbackId, score, cost);
    }

    @Transactional
    public void markFailed(Long feedbackId, String errorMessage) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));
        feedback.setComment(errorMessage);
        feedback.setStatus(FeedbackStatus.FAILED);
        feedbackRepository.save(feedback);
        log.warn("Feedback {} FAILED: {}", feedbackId, errorMessage);
    }
    @Transactional
    public RepoAnalysisContext prepareAuditContext(Long repoId, String username) {
        return prepareAuditContext(repoId, username, null, null);
    }

    @Transactional
    public RepoAnalysisContext prepareAuditContext(Long repoId, String username, String overrideAi, String overrideModel) {
        RepositoryEntity repository = repositoryService.getRepositoryEntityById(repoId, username);
        String repoFullName = repository.getFullName();

        String aiType = StringConstants.DEFAULT_REPOSITORY_AI_NAME;
        String modelName = StringConstants.DEFAULT_REPOSITORY_AI_MODEL;

        if (repository.getAiModel() != null) {
            aiType = repository.getAiModel().getAi();
            modelName = repository.getAiModel().getModel();
        }

        if (overrideAi != null && !overrideAi.isBlank()) {
            aiType = overrideAi;
        }
        if (overrideModel != null && !overrideModel.isBlank()) {
            modelName = overrideModel;
        }

        Feedback feedback = new Feedback();
        feedback.setRepository(repository);
        feedback.setRepoFullName(repoFullName);
        feedback.setComment("Audit in progress...");
        feedback.setModel(aiType + "/" + modelName);
        feedback.setReviewedByUsername(username);
        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedback.setFeedbackType(FeedbackType.PROJECT_AUDIT);
        feedback.setRate(0);
        feedback = feedbackRepository.save(feedback);

        return new RepoAnalysisContext(repoId, repoFullName, aiType, modelName, feedback.getId());
    }

}