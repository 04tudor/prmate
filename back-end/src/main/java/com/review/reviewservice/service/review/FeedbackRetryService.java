package com.review.reviewservice.service.review;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackStatus;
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
            throw new IllegalArgumentException("Can only retry failed feedback. Current status: " + feedback.getStatus());
        }

        RepositoryEntity repository = feedback.getRepository();
        AiModel aiModel = repository.getAiModel();
        String aiName = aiModel != null ? aiModel.getAi().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
        String modelName = aiModel != null ? aiModel.getModel() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
        List<String> aspects = (repository.getReviewAspects() != null && !repository.getReviewAspects().isEmpty())
                ? repository.getReviewAspects()
                : StringConstants.DEFAULT_ASPECTS;

        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedbackRepository.save(feedback);

        log.info("Retrying feedback {} for user {}", feedbackId, username);

        if (feedback.getPrId() != null) {
            retryPullRequest(feedback, aiName, modelName, aspects, username);
        } else if (feedback.getCommitHash() != null) {
            retryCommit(feedback, aiName, modelName, aspects, username);
        } else {
            feedback.setStatus(FeedbackStatus.FAILED);
            feedback.setComment("Cannot retry: missing PR ID and commit hash");
            feedbackRepository.save(feedback);
            throw new IllegalArgumentException("Feedback has neither PR ID nor commit hash");
        }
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

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Fetching PR files"
                ));

                List<FileData> files = bitbucketService.getModifiedFilesForPR(
                        repoFullName, prId, username
                );

                if (files.isEmpty()) {
                    log.warn("No files found for PR #{} retry", prId);
                    feedbackService.updateFeedbackAsFailed(feedback.getId(), "No files Provided to review");
                    sendWsUpdate(username, Map.of(
                            StringConstants.STAGE_KEY, "No files Provided to review",
                            "error", "No files Provided to review",
                            "feedbackId", feedback.getId()
                    ));
                    return;
                }

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "AI analyzing code",
                        "aspectsCount", aspects.size(),
                        "aiModel", aiName + " / " + modelName
                ));

                ReviewResult reviewResult = codeReviewService.reviewFiles(
                        username, files, aiName, modelName, aspects, true
                );

                if (!reviewResult.isSuccess()) {
                    log.error("Retry failed for PR #{}: {}", prId, reviewResult.getGeneralFeedback());
                    feedbackService.updateFeedbackAsFailed(feedback.getId(), reviewResult.getGeneralFeedback());
                    sendWsUpdate(username, Map.of(
                            StringConstants.STAGE_KEY, "Retry failed",
                            "error", reviewResult.getGeneralFeedback(),
                            "feedbackId", feedback.getId()
                    ));
                    return;
                }

                String generalFeedback = reviewResult.getGeneralFeedback();
                if (generalFeedback == null || generalFeedback.trim().isEmpty()) {
                    feedbackService.updateFeedbackAsFailed(feedback.getId(), "No feedback generated");
                    sendWsUpdate(username, Map.of(
                            StringConstants.STAGE_KEY, "No feedback generated",
                            "error", "No feedback generated",
                            "feedbackId", feedback.getId()
                    ));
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
                        StringConstants.STAGE_KEY, "Posting comment to PR "+prId
                ));

                bitbucketService.postCommentToPR(repoFullName, prId, fullComment, username);

                if (reviewResult.hasInlineComments()) {
                    sendWsUpdate(username, Map.of(
                            StringConstants.STAGE_KEY, "Posting inline comments"
                    ));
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

                log.info("Successfully retried feedback {} for PR #{}", feedback.getId(), prId);

            } catch (Exception e) {
                log.error("Error retrying PR feedback {}: {}", feedback.getId(), e.getMessage(), e);
                feedbackService.updateFeedbackAsFailed(feedback.getId(), "Retry error: " + e.getMessage());
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", feedback.getId()
                ));
            }
        });
    }

    private void retryCommit(Feedback feedback, String aiName, String modelName,
                             List<String> aspects, String username) {
        CompletableFuture.runAsync(() -> {
            try {
                String commitHash = feedback.getCommitHash();
                String repoFullName = feedback.getRepoFullName();

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Retrying commit " + commitHash.substring(0, 7)
                ));

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Fetching commit files"
                ));

                List<FileData> files = bitbucketService.getModifiedFilesForCommit(
                        repoFullName, commitHash, username
                );

                if (files.isEmpty()) {
                    log.warn("No files found for commit {} retry", commitHash);
                    feedbackService.updateFeedbackAsFailed(feedback.getId(), "No files Provided to review");
                    sendWsUpdate(username, Map.of(
                            StringConstants.STAGE_KEY, "No files Provided to review",
                            "error", "No files Provided to review",
                            "feedbackId", feedback.getId()
                    ));
                    return;
                }

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "AI analyzing code",
                        "aspectsCount", aspects.size(),
                        "aiModel", aiName + " / " + modelName
                ));

                ReviewResult reviewResult = codeReviewService.reviewFiles(
                        username, files, aiName, modelName, aspects, false
                );

                if (!reviewResult.isSuccess()) {
                    log.error("Retry failed for commit {}: {}", commitHash, reviewResult.getGeneralFeedback());
                    feedbackService.updateFeedbackAsFailed(feedback.getId(), reviewResult.getGeneralFeedback());
                    sendWsUpdate(username, Map.of(
                            StringConstants.STAGE_KEY, "Retry failed",
                            "error", reviewResult.getGeneralFeedback(),
                            "feedbackId", feedback.getId()
                    ));
                    return;
                }

                String generalFeedback = reviewResult.getGeneralFeedback();
                if (generalFeedback == null || generalFeedback.trim().isEmpty()) {
                    feedbackService.updateFeedbackAsFailed(feedback.getId(), "No feedback generated");
                    sendWsUpdate(username, Map.of(
                            StringConstants.STAGE_KEY, "No feedback generated",
                            "error", "No feedback generated",
                            "feedbackId", feedback.getId()
                    ));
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

                log.info("Successfully retried feedback {} for commit {}", feedback.getId(), commitHash);

            } catch (Exception e) {
                log.error("Error retrying commit feedback {}: {}", feedback.getId(), e.getMessage(), e);
                feedbackService.updateFeedbackAsFailed(feedback.getId(), "Retry error: " + e.getMessage());
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", feedback.getId()
                ));
            }
        });
    }


    private void sendWsUpdate(String username, Map<String, Object> payload) {
        messagingTemplate.convertAndSend(StringConstants.WS_DEST + username, payload);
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