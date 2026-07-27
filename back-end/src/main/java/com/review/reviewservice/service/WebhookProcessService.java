package com.review.reviewservice.service;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.dto.bitbucket.*;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.service.bitbucket.BitbucketService;
import com.review.reviewservice.service.github.GithubWebhookService;
import com.review.reviewservice.service.review.CodeReviewService;
import com.review.reviewservice.util.ReviewScoreExtractor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
@Slf4j
@Service
@RequiredArgsConstructor
public class WebhookProcessService {
    private final BitbucketService bitbucketService;
    private final GithubWebhookService githubWebhookService;
    private final CodeReviewService codeReviewService;
    private final FeedbackService feedbackService;
    private final RepositoryService repositoryService;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public void processPushReview(
            BitbucketPushPayload payload,
            User configUser,
            String configUsername,
            String repoFullName,
            String commitHash,
            String commitMessage,
            String authorDisplayName,
            String authorUuid,
            String aiType,
            String modelName,
            List<String> effectiveAspects,
            boolean includeInlineComments) {
        String shortCommitHash = shortCommit(commitHash);

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "Processing commit " + shortCommitHash));

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Fetching modified files"));

        List<FileData> files = bitbucketService.getModifiedFilesFromPush(payload, commitHash, configUsername);

        if (files.isEmpty()) {
            log.info("No relevant files to review in commit {}", commitHash);
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "No files to review"));
            return;
        }

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "AI analyzing code",
                "aspectsCount", effectiveAspects.size(),
                "aiModel", aiType + " / " + modelName
        ));

        ReviewResult reviewResult =
                codeReviewService.reviewFiles(configUsername,files, aiType, modelName, effectiveAspects, includeInlineComments);

        RepositoryEntity repoEntity = repositoryService.getRepositoryEntityByFullName(repoFullName, configUsername);

        if (!reviewResult.isSuccess()) {
            log.error("Review failed for commit {} in {}: {}",
                    shortCommitHash, repoFullName, reviewResult.getGeneralFeedback());

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Review failed",
                    "error", reviewResult.getGeneralFeedback()
            ));

            feedbackService.saveWithStatus(
                    null,
                    repoEntity,
                    reviewResult.getGeneralFeedback(),
                    modelName,
                    authorUuid,
                    authorDisplayName,
                    configUsername,
                    0,
                    commitHash,
                    reviewResult.getCost(),
                    FeedbackStatus.FAILED,
                    0
            );
            return;
        }

        String generalFeedback = reviewResult.getGeneralFeedback();
        if (generalFeedback == null || generalFeedback.trim().isEmpty()) {
            log.warn("No feedback generated for commit {}", commitHash);
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "No feedback generated"));
            return;
        }

        int rate = extractRate(generalFeedback);
        LocalDateTime now = LocalDateTime.now();
        String formattedTime = now.format(StringConstants.TIME_FMT);

        String header = String.format("""
                **Automated Ai Code Review (Push)**  
                For: **@%s**  
                Commit: %s
                Message: %s
                Generated At: %s  
                Model: %s (%s)                  
                ---
                """,
                authorDisplayName,
                shortCommitHash,
                safeCommitMessage(commitMessage),
                formattedTime,
                aiType.toUpperCase(),
                modelName);

        String fullComment = header + generalFeedback;

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting comment to commit"));

        bitbucketService.postCommentToPush(payload, commitHash, fullComment, configUsername);

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Saving feedback"));


        feedbackService.saveWithStatus(
                null,
                repoEntity,
                generalFeedback,
                modelName,
                authorUuid,
                authorDisplayName,
                configUsername,
                rate,
                commitHash,
                reviewResult.getCost(),
                FeedbackStatus.COMPLETED,
                0
        );
        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "Done",
                "status", "Done",
                "commit", shortCommitHash,
                "repo", repoFullName
        ));
    }

    @Transactional
    public void processGithubPushReview(
            User configUser,
            String configUsername,
            String repoFullName,
            String commitHash,
            String commitMessage,
            String authorDisplayName,
            String authorUuid,
            String aiType,
            String modelName,
            List<String> effectiveAspects,
            boolean includeInlineComments) {
        String shortCommitHash = shortCommit(commitHash);

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "Processing commit " + shortCommitHash));

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Fetching modified files"));

        List<FileData> files = githubWebhookService.getModifiedFilesForPush(repoFullName, commitHash, configUsername);

        if (files.isEmpty()) {
            log.info("No relevant files to review in GitHub commit {}", commitHash);
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "No files to review"));
            return;
        }

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "AI analyzing code",
                "aspectsCount", effectiveAspects.size(),
                "aiModel", aiType + " / " + modelName
        ));

        ReviewResult reviewResult =
                codeReviewService.reviewFiles(configUsername, files, aiType, modelName, effectiveAspects, includeInlineComments);

        RepositoryEntity repoEntity = repositoryService.getRepositoryEntityByFullName(repoFullName, configUsername);

        if (!reviewResult.isSuccess()) {
            log.error("Review failed for GitHub commit {} in {}: {}",
                    shortCommitHash, repoFullName, reviewResult.getGeneralFeedback());

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Review failed",
                    "error", reviewResult.getGeneralFeedback()
            ));

            feedbackService.saveWithStatus(
                    null,
                    repoEntity,
                    reviewResult.getGeneralFeedback(),
                    modelName,
                    authorUuid,
                    authorDisplayName,
                    configUsername,
                    0,
                    commitHash,
                    reviewResult.getCost(),
                    FeedbackStatus.FAILED,
                    0
            );
            return;
        }

        String generalFeedback = reviewResult.getGeneralFeedback();
        if (generalFeedback == null || generalFeedback.trim().isEmpty()) {
            log.warn("No feedback generated for GitHub commit {}", commitHash);
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "No feedback generated"));
            return;
        }

        int rate = extractRate(generalFeedback);
        LocalDateTime now = LocalDateTime.now();
        String formattedTime = now.format(StringConstants.TIME_FMT);

        String header = String.format("""
                **Automated AI Code Review (Push)**  
                For: **@%s**  
                Commit: %s
                Message: %s
                Generated At: %s  
                Model: %s (%s)                  
                ---
                """,
                authorDisplayName,
                shortCommitHash,
                safeCommitMessage(commitMessage),
                formattedTime,
                aiType.toUpperCase(),
                modelName);

        String fullComment = header + generalFeedback;

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting comment to commit"));
        githubWebhookService.postCommentToCommit(repoFullName, commitHash, fullComment, configUsername);

        int postedInlineCount = 0;
        if (includeInlineComments && reviewResult.hasInlineComments()) {
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting inline comments"));
            for (InlineComment inline : reviewResult.getInlineComments()) {
                boolean posted = githubWebhookService.postInlineCommentToCommit(repoFullName, commitHash, inline, configUsername);
                if (posted) {
                    postedInlineCount++;
                }
            }
        }

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Saving feedback"));

        feedbackService.saveWithStatus(
                null,
                repoEntity,
                generalFeedback,
                modelName,
                authorUuid,
                authorDisplayName,
                configUsername,
                rate,
                commitHash,
                reviewResult.getCost(),
                FeedbackStatus.COMPLETED,
                postedInlineCount
        );

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "Done",
                "status", "Done",
                "commit", shortCommitHash,
                "repo", repoFullName
        ));
    }

    @Transactional
    public void processPullRequestReview(
            BitbucketPullRequestPayload payload,
            User configUser,
            String configUsername,
            String repoFullName,
            String authorDisplayName,
            String authorUuid,
            BitbucketPullRequestPayload.PullRequest pr,
            String aiType,
            String modelName,
            List<String> effectiveAspects,
            boolean includeInlineComments) {

        Long prId = pr.getId();

        if (feedbackService.existsCompletedFeedback(prId, repoFullName, configUsername)) {
            log.info("Completed feedback already exists for PR #{} in {}, skipping", prId, repoFullName);
            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Skipped - feedback already exists",
                    "prId", prId
            ));
            return;
        }

        feedbackService.deleteFailedFeedback(prId, repoFullName, configUsername);

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Processing PR #" + prId));

        RepositoryEntity repoEntity = repositoryService.getRepositoryEntityByFullName(repoFullName, configUsername);

        try {
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Fetching modified files"));
            List<FileData> files = bitbucketService.getModifiedFiles(payload, configUsername);

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "AI analyzing code",
                    "aspectsCount", effectiveAspects.size(),
                    "aiModel", aiType + " / " + modelName
            ));

            ReviewResult reviewResult =
                    codeReviewService.reviewFiles(configUsername ,files, aiType, modelName, effectiveAspects, includeInlineComments);

            String generalFeedback = reviewResult.getGeneralFeedback();
            if (!reviewResult.isSuccess()) {
                String errorMessage = "Error: " + (reviewResult.getGeneralFeedback() != null
                        ? reviewResult.getGeneralFeedback()
                        : "Unknown error occurred");

                log.error("Review failed for PR #{} in {}: {}",
                        pr.getId(), repoFullName, errorMessage);

                sendWsUpdate(configUsername, Map.of(
                        StringConstants.STAGE_KEY, "Review failed",
                        "error", errorMessage
                ));

                feedbackService.saveWithStatus(
                        prId,
                        repoEntity,
                        errorMessage,
                        modelName,
                        authorUuid,
                        authorDisplayName,
                        configUsername,
                        0,
                        null,
                        BigDecimal.valueOf(0.0),
                        FeedbackStatus.FAILED,
                        0
                );
                return;
            }

            int rate = extractRate(generalFeedback);
            LocalDateTime now = LocalDateTime.now();
            String formattedTime = now.format(StringConstants.TIME_FMT);

            String header = String.format("""
                **Automated AI Code Review**  
                For: **@%s**  
                Generated At: %s  
                Model: %s (%s)                  
                ---
                """,
                    authorDisplayName,
                    formattedTime,
                    aiType.toUpperCase(),
                    modelName);

            String fullComment = header + generalFeedback;

            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting general comment"));
            bitbucketService.postCommentToPullRequest(payload, fullComment, configUsername);

            int postedInlineCount = 0;
            if (includeInlineComments && reviewResult.hasInlineComments()) {
                sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting inline comments"));
                postedInlineCount = bitbucketService.postInlineCommentsToPR(
                        repoFullName,
                        prId,
                        reviewResult.getInlineComments(),
                        configUsername
                );
            }

            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Saving feedback"));

            feedbackService.saveWithStatus(
                    prId,
                    repoEntity,
                    generalFeedback,
                    modelName,
                    authorUuid,
                    authorDisplayName,
                    configUsername,
                    rate,
                    null,
                    reviewResult.getCost(),
                    FeedbackStatus.COMPLETED,
                    postedInlineCount
            );

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Done",
                    "status", "Done",
                    "prId", prId,
                    "repo", repoFullName
            ));

        } catch (Exception e) {
            log.error("Failed to process PR #{}: {}", prId, e.getMessage(), e);

            feedbackService.saveWithStatus(
                    prId,
                    repoEntity,
                    "Error: " + e.getMessage(),
                    modelName,
                    authorUuid,
                    authorDisplayName,
                    configUsername,
                    0,
                    null,
                    BigDecimal.valueOf(0.0),
                    FeedbackStatus.FAILED,
                    0
            );

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Error",
                    "error", e.getMessage(),
                    "canRetry", true
            ));

            throw e;
        }
    }

    @Transactional
    public void processGithubPullRequestReview(
            User configUser,
            String configUsername,
            String repoFullName,
            String authorDisplayName,
            String authorUuid,
            Long prId,
            String aiType,
            String modelName,
            List<String> effectiveAspects,
            boolean includeInlineComments) {

        if (feedbackService.existsCompletedFeedback(prId, repoFullName, configUsername)) {
            log.info("Completed feedback already exists for GitHub PR #{} in {}, skipping", prId, repoFullName);
            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Skipped - feedback already exists",
                    "prId", prId
            ));
            return;
        }

        feedbackService.deleteFailedFeedback(prId, repoFullName, configUsername);

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Processing PR #" + prId));

        RepositoryEntity repoEntity = repositoryService.getRepositoryEntityByFullName(repoFullName, configUsername);

        try {
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Fetching modified files"));
            String headSha = githubWebhookService.getPullRequestHeadSha(repoFullName, prId, configUsername);
            List<FileData> files = githubWebhookService.getModifiedFilesForPullRequest(repoFullName, prId, configUsername, headSha);

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "AI analyzing code",
                    "aspectsCount", effectiveAspects.size(),
                    "aiModel", aiType + " / " + modelName
            ));

            ReviewResult reviewResult =
                    codeReviewService.reviewFiles(configUsername, files, aiType, modelName, effectiveAspects, includeInlineComments);

            String generalFeedback = reviewResult.getGeneralFeedback();
            if (!reviewResult.isSuccess()) {
                String errorMessage = "Error: " + (reviewResult.getGeneralFeedback() != null
                        ? reviewResult.getGeneralFeedback()
                        : "Unknown error occurred");

                log.error("Review failed for GitHub PR #{} in {}: {}", prId, repoFullName, errorMessage);

                sendWsUpdate(configUsername, Map.of(
                        StringConstants.STAGE_KEY, "Review failed",
                        "error", errorMessage
                ));

                feedbackService.saveWithStatus(
                        prId,
                        repoEntity,
                        errorMessage,
                        modelName,
                        authorUuid,
                        authorDisplayName,
                        configUsername,
                        0,
                        null,
                        BigDecimal.valueOf(0.0),
                        FeedbackStatus.FAILED,
                        0
                );
                return;
            }

            int rate = extractRate(generalFeedback);
            LocalDateTime now = LocalDateTime.now();
            String formattedTime = now.format(StringConstants.TIME_FMT);

            String header = String.format("""
                **Automated AI Code Review**  
                For: **@%s**  
                Generated At: %s  
                Model: %s (%s)                  
                ---
                """,
                    authorDisplayName,
                    formattedTime,
                    aiType.toUpperCase(),
                    modelName);

            String fullComment = header + generalFeedback;

            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting general comment"));
            githubWebhookService.postCommentToPullRequest(repoFullName, prId, fullComment, configUsername);

            int postedInlineCount = 0;
            if (includeInlineComments && reviewResult.hasInlineComments()) {
                sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting inline comments"));
                for (InlineComment inline : reviewResult.getInlineComments()) {
                    boolean posted = githubWebhookService.postInlineCommentToPullRequest(repoFullName, prId, headSha, inline, configUsername);
                    if (posted) {
                        postedInlineCount++;
                    }
                }
            }

            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Saving feedback"));

            feedbackService.saveWithStatus(
                    prId,
                    repoEntity,
                    generalFeedback,
                    modelName,
                    authorUuid,
                    authorDisplayName,
                    configUsername,
                    rate,
                    null,
                    reviewResult.getCost(),
                    FeedbackStatus.COMPLETED,
                    postedInlineCount
            );

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Done",
                    "status", "Done",
                    "prId", prId,
                    "repo", repoFullName
            ));

        } catch (Exception e) {
            log.error("Failed to process GitHub PR #{}: {}", prId, e.getMessage(), e);

            feedbackService.saveWithStatus(
                    prId,
                    repoEntity,
                    "Error: " + e.getMessage(),
                    modelName,
                    authorUuid,
                    authorDisplayName,
                    configUsername,
                    0,
                    null,
                    BigDecimal.valueOf(0.0),
                    FeedbackStatus.FAILED,
                    0
            );

            sendWsUpdate(configUsername, Map.of(
                    StringConstants.STAGE_KEY, "Error",
                    "error", e.getMessage(),
                    "canRetry", true
            ));

            throw e;
        }
    }

    private void sendWsUpdate(String username, Map<String, Object> payload) {
        messagingTemplate.convertAndSend(StringConstants.WS_DEST + username, payload);
    }

    private int extractRate(String feedback) {
        return ReviewScoreExtractor.extractScore(feedback);
    }

    private String shortCommit(String commitHash) {
        if (commitHash == null || commitHash.isBlank()) {
            return "unknown";
        }
        return commitHash.length() <= 7 ? commitHash : commitHash.substring(0, 7);
    }

    private String safeCommitMessage(String commitMessage) {
        if (commitMessage == null || commitMessage.isBlank()) {
            return "(no commit message)";
        }
        return commitMessage.trim();
    }
}
