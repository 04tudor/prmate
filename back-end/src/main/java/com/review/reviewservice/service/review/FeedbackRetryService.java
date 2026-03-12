package com.review.reviewservice.service.review;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.dto.FeedbackType;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.dto.bitbucket.ReviewResult;
import com.review.reviewservice.service.FeedbackService;
import com.review.reviewservice.service.bitbucket.BitbucketService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class FeedbackRetryService {

    private final FeedbackRepository feedbackRepository;
    private final BitbucketService bitbucketService;
    private final CodeReviewService codeReviewService;
    private final ProjectAuditService projectAuditService;
    private final ProjectAnalysisService projectAnalysisService;
    private final FeedbackService feedbackService;
    private final SimpMessagingTemplate messagingTemplate;


    @Transactional
    public void retryFailedFeedback(Long feedbackId, String username) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        if (!feedback.getReviewedByUsername().equals(username)) {
            throw new IllegalArgumentException("Not authorized to retry this feedback");
        }

        if (feedback.getStatus() != FeedbackStatus.FAILED) {
            throw new IllegalArgumentException(
                    "Can only retry failed feedback. Current status: " + feedback.getStatus()
            );
        }

        log.info("Retrying failed feedback {} (type: {}) for user {}",
                feedbackId, feedback.getFeedbackType(), username);

        FeedbackType type = feedback.getFeedbackType();
        switch (type) {
            case PROJECT_AUDIT:
                retryAudit(feedback, username);
                break;
            case PROJECT_ANALYSIS:
                retryAnalysis(feedback, username);
                break;
            case PR_REVIEW:
                retryPr(feedback, username);
                break;
            case PUSH_REVIEW:
                retryCommit(feedback, username);
                break;
            default:
                throw new IllegalArgumentException("Unknown feedback type: " + type);
        }
    }

    private void retryAudit(Feedback feedback, String username) {
        log.info("Retrying audit feedback {} for user {}", feedback.getId(), username);

        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedbackRepository.save(feedback);

        CompletableFuture.runAsync(() -> {
            try {
                Long repoId = feedback.getRepository().getId();
                String branch = extractBranchFromComment(feedback.getComment());
                String aiType = extractAiTypeFromModel(feedback.getModel());
                String model = extractModelName(feedback.getModel());

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Retrying project audit",
                        "feedbackId", feedback.getId()
                ));

                projectAuditService.auditProjectAsync(repoId, branch, username, aiType, model, feedback.getId());

            } catch (Exception e) {
                log.error("Error retrying audit feedback {}: {}", feedback.getId(), e.getMessage(), e);
                feedback.setStatus(FeedbackStatus.FAILED);
                feedback.setComment("Retry failed: " + e.getMessage());
                feedbackRepository.save(feedback);
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", feedback.getId()
                ));
            }
        });
    }

    private void retryAnalysis(Feedback feedback, String username) {
        log.info("Retrying analysis feedback {} for user {}", feedback.getId(), username);

        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedbackRepository.save(feedback);

        CompletableFuture.runAsync(() -> {
            try {
                Long repoId = feedback.getRepository().getId();
                String branch = extractBranchFromComment(feedback.getComment());
                String aiType = extractAiTypeFromModel(feedback.getModel());
                String model = extractModelName(feedback.getModel());

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Retrying project analysis",
                        "feedbackId", feedback.getId()
                ));

                projectAnalysisService.analyzeProjectAsync(repoId, branch, username, aiType, model, feedback.getId());

            } catch (Exception e) {
                log.error("Error retrying analysis feedback {}: {}", feedback.getId(), e.getMessage(), e);
                feedback.setStatus(FeedbackStatus.FAILED);
                feedback.setComment("Retry failed: " + e.getMessage());
                feedbackRepository.save(feedback);
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", feedback.getId()
                ));
            }
        });
    }


    private void retryPr(Feedback feedback, String username) {
        log.info("Retrying PR feedback {} for user {}", feedback.getId(), username);

        RepositoryEntity repository = feedback.getRepository();
        AiModel aiModel = repository.getAiModel();
        String aiName = aiModel != null ? aiModel.getAi().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
        String modelName = aiModel != null ? aiModel.getModel() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
        List<String> aspects = (repository.getReviewAspects() != null && !repository.getReviewAspects().isEmpty())
                ? repository.getReviewAspects()
                : StringConstants.DEFAULT_ASPECTS;

        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedbackRepository.save(feedback);

        retryPullRequest(feedback, aiName, modelName, aspects, username);
    }


    private void retryCommit(Feedback feedback, String username) {
        log.info("Retrying commit feedback {} for user {}", feedback.getId(), username);

        RepositoryEntity repository = feedback.getRepository();
        AiModel aiModel = repository.getAiModel();
        String aiName = aiModel != null ? aiModel.getAi().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
        String modelName = aiModel != null ? aiModel.getModel() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
        List<String> aspects = (repository.getReviewAspects() != null && !repository.getReviewAspects().isEmpty())
                ? repository.getReviewAspects()
                : StringConstants.DEFAULT_ASPECTS;

        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedbackRepository.save(feedback);

        retryCommitReview(feedback, aiName, modelName, aspects, username);
    }


    private void retryPullRequest(Feedback feedback, String aiName, String modelName,
                                  List<String> aspects, String username) {
        CompletableFuture.runAsync(() -> {
            try {
                Long prId = feedback.getPrId();
                String repoFullName = feedback.getRepoFullName();

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Retrying PR #" + prId
                ));

                List<FileData> files = bitbucketService.getModifiedFilesForPR(
                        repoFullName, prId, username
                );

                if (files.isEmpty()) {
                    log.warn("No files found for PR #{} retry", prId);
                    feedback.setStatus(FeedbackStatus.FAILED);
                    feedback.setComment("No files to review");
                    feedbackRepository.save(feedback);
                    return;
                }

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "AI analyzing code"
                ));

                ReviewResult reviewResult = codeReviewService.reviewFiles(
                        username, files, aiName, modelName, aspects, true
                );

                if (!reviewResult.isSuccess()) {
                    log.error("PR review retry failed for {}: {}", prId, reviewResult.getGeneralFeedback());
                    feedback.setStatus(FeedbackStatus.FAILED);
                    feedback.setComment(reviewResult.getGeneralFeedback());
                    feedbackRepository.save(feedback);
                    return;
                }

                String generalFeedback = reviewResult.getGeneralFeedback();
                if (generalFeedback == null || generalFeedback.trim().isEmpty()) {
                    feedback.setStatus(FeedbackStatus.FAILED);
                    feedback.setComment("No feedback generated");
                    feedbackRepository.save(feedback);
                    return;
                }

                int rate = extractRate(generalFeedback);

                String formattedTime = LocalDateTime.now().format(StringConstants.TIME_FMT);
                String header = String.format("""
                    **Automated AI Code Review (Retry)**  
                    For: **@%s**  
                    Generated At: %s  
                    Model: %s (%s)                  
                    ---
                    """,
                        feedback.getPrAuthorUsername(),
                        formattedTime,
                        aiName.toUpperCase(),
                        modelName);

                String fullComment = header + generalFeedback;

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Posting comment to PR"
                ));

                bitbucketService.postCommentToPR(repoFullName, prId, fullComment, username);

                if (reviewResult.hasInlineComments()) {
                    bitbucketService.postInlineCommentsToPR(
                            repoFullName, prId, reviewResult.getInlineComments(), username
                    );
                }

                feedback.setComment(generalFeedback);
                feedback.setRate(rate);
                feedback.setCost(reviewResult.getCost());
                feedback.setStatus(FeedbackStatus.COMPLETED);
                feedbackRepository.save(feedback);

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Done",
                        "status", "Done",
                        "prId", prId,
                        "feedbackId", feedback.getId()
                ));

                log.info("Successfully retried PR feedback {} for PR #{}", feedback.getId(), prId);

            } catch (Exception e) {
                log.error("Error retrying PR feedback {}: {}", feedback.getId(), e.getMessage(), e);
                feedback.setStatus(FeedbackStatus.FAILED);
                feedback.setComment("Retry error: " + e.getMessage());
                feedbackRepository.save(feedback);

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", feedback.getId()
                ));
            }
        });
    }

    private void retryCommitReview(Feedback feedback, String aiName, String modelName,
                                   List<String> aspects, String username) {
        CompletableFuture.runAsync(() -> {
            try {
                String commitHash = feedback.getCommitHash();
                String repoFullName = feedback.getRepoFullName();

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Retrying commit " + commitHash.substring(0, 7)
                ));

                List<FileData> files = bitbucketService.getModifiedFilesForCommit(
                        repoFullName, commitHash, username
                );

                if (files.isEmpty()) {
                    log.warn("No files found for commit {} retry", commitHash);
                    feedback.setStatus(FeedbackStatus.FAILED);
                    feedback.setComment("No files to review");
                    feedbackRepository.save(feedback);
                    return;
                }

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "AI analyzing code"
                ));

                ReviewResult reviewResult = codeReviewService.reviewFiles(
                        username, files, aiName, modelName, aspects, false
                );

                if (!reviewResult.isSuccess()) {
                    log.error("Commit review retry failed for {}: {}", commitHash, reviewResult.getGeneralFeedback());
                    feedback.setStatus(FeedbackStatus.FAILED);
                    feedback.setComment(reviewResult.getGeneralFeedback());
                    feedbackRepository.save(feedback);
                    return;
                }

                String generalFeedback = reviewResult.getGeneralFeedback();
                if (generalFeedback == null || generalFeedback.trim().isEmpty()) {
                    feedback.setStatus(FeedbackStatus.FAILED);
                    feedback.setComment("No feedback generated");
                    feedbackRepository.save(feedback);
                    return;
                }

                int rate = extractRate(generalFeedback);

                String formattedTime = LocalDateTime.now().format(StringConstants.TIME_FMT);
                String header = String.format("""
                    **Automated AI Code Review (Retry)**  
                    For: **@%s**  
                    Commit: %s
                    Generated At: %s  
                    Model: %s (%s)                  
                    ---
                    """,
                        feedback.getPrAuthorUsername(),
                        commitHash.substring(0, 7),
                        formattedTime,
                        aiName.toUpperCase(),
                        modelName);

                String fullComment = header + generalFeedback;

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Posting comment to commit"
                ));

                bitbucketService.postCommentToPush(repoFullName, commitHash, fullComment, username);

                feedback.setComment(generalFeedback);
                feedback.setRate(rate);
                feedback.setCost(reviewResult.getCost());
                feedback.setStatus(FeedbackStatus.COMPLETED);
                feedbackRepository.save(feedback);

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Done",
                        "status", "Done",
                        "commit", commitHash.substring(0, 7),
                        "feedbackId", feedback.getId()
                ));

                log.info("Successfully retried commit feedback {} for commit {}", feedback.getId(), commitHash);

            } catch (Exception e) {
                log.error("Error retrying commit feedback {}: {}", feedback.getId(), e.getMessage(), e);
                feedback.setStatus(FeedbackStatus.FAILED);
                feedback.setComment("Retry error: " + e.getMessage());
                feedbackRepository.save(feedback);

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", feedback.getId()
                ));
            }
        });
    }


    private String extractAiTypeFromModel(String model) {
        if (model == null) return StringConstants.DEFAULT_REPOSITORY_AI_NAME;

        String aiPart = model.contains("/") ? model.split("/")[0] : model;
        String lower = aiPart.toLowerCase();

        if (lower.contains("gpt")) return "chatgpt";
        if (lower.contains("claude")) return "anthropic";
        if (lower.contains("gemini")) return "gemini";

        return StringConstants.DEFAULT_REPOSITORY_AI_NAME;
    }

    private String extractModelName(String model) {
        if (model == null) return StringConstants.DEFAULT_REPOSITORY_AI_MODEL;

        if (model.contains("/")) {
            return model.split("/")[1];
        }

        return model;
    }

    private String extractBranchFromComment(String comment) {
        if (comment == null) return null;

        String[] lines = comment.split("\\n");
        for (String line : lines) {
            if (line.toLowerCase().contains("branch:")) {
                String[] parts = line.split(":");
                if (parts.length > 1) {
                    return parts[1].trim();
                }
            }
        }
        return null;
    }

    private void sendWsUpdate(String username, Map<String, Object> payload) {
        try {
            messagingTemplate.convertAndSend(StringConstants.WS_DEST + username, payload);
        } catch (Exception e) {
            log.warn("Failed to send WebSocket update: {}", e.getMessage());
        }
    }

    private int extractRate(String feedback) {
        java.util.regex.Pattern numPattern = java.util.regex.Pattern.compile("\\b(\\d{1,3})\\b");
        String[] lines = feedback.split("\\r?\\n");

        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].toLowerCase();
            if (line.contains("rate")) {
                if (i + 1 < lines.length) {
                    String next = lines[i + 1].trim();
                    try {
                        return clampRate(Integer.parseInt(next.replaceAll("\\D", "")));
                    } catch (NumberFormatException ignored) {
                    }
                }
                java.util.regex.Matcher m = numPattern.matcher(line);
                if (m.find()) return clampRate(Integer.parseInt(m.group(1)));
            }
        }

        java.util.regex.Matcher m = numPattern.matcher(feedback);
        int last = 0;
        while (m.find()) last = Integer.parseInt(m.group(1));
        return clampRate(last);
    }

    private int clampRate(int rate) {
        return Math.max(0, Math.min(100, rate));
    }
}