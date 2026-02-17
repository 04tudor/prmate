package com.review.reviewservice.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.*;
import com.review.reviewservice.dto.bitbucket.BitbucketPullRequestPayload;
import com.review.reviewservice.dto.bitbucket.BitbucketPushPayload;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.dto.bitbucket.InlineComment;
import com.review.reviewservice.exceptions.ResourceNotFoundException;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.WebhookToken;
import com.review.reviewservice.model.repository.WebhookTokenRepository;
import com.review.reviewservice.service.*;
import com.review.reviewservice.dto.bitbucket.ReviewResult;
import com.review.reviewservice.service.bitbucket.BitbucketService;
import com.review.reviewservice.service.review.CodeReviewService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@RestController
@RequestMapping("/webhook")
@RequiredArgsConstructor
public class WebhookController {

    private final BitbucketService bitbucketService;
    private final CodeReviewService codeReviewService;
    private final FeedbackService feedbackService;
    private final RepositoryService repositoryService;
    private final WebhookTokenRepository webhookTokenRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    @PostMapping("/bitbucket/{token}")
    public ResponseEntity<String> receiveWebhook(
            @PathVariable String token,
            @RequestBody Map<String, Object> rawPayload) {

        WebhookToken wt = webhookTokenRepository.findByTokenAndActiveTrue(token)
                .orElseThrow(() -> new ResourceNotFoundException("Invalid or inactive token"));

        User configUser = wt.getUser();
        String configUsername = configUser.getUsername();

        if (rawPayload.containsKey("push")) {
            return handlePushEvent(rawPayload, configUser, configUsername);
        }

        if (rawPayload.containsKey("pullrequest")) {
            return handlePullRequestEvent(rawPayload, configUser, configUsername);
        }

        log.warn("Unknown webhook event type");
        return ResponseEntity.ok("Event type not supported");
    }

    private ResponseEntity<String> handlePushEvent(
            Map<String, Object> rawPayload,
            User configUser,
            String configUsername) {

        try {
            BitbucketPushPayload payload = objectMapper.convertValue(rawPayload, BitbucketPushPayload.class);

            if (payload.getPush() == null ||
                    payload.getPush().getChanges() == null ||
                    payload.getPush().getChanges().isEmpty()) {
                log.info("Ignoring push event - no changes");
                return ResponseEntity.ok("Push event ignored - no changes");
            }

            BitbucketPushPayload.Change change = payload.getPush().getChanges().getFirst();

            if (change.getNewBranch() == null) {
                log.info("Ignoring branch deletion event");
                return ResponseEntity.ok("Branch deletion ignored");
            }

            if (change.isClosed()) {
                log.info("Ignoring closed branch event");
                return ResponseEntity.ok("Closed branch ignored");
            }

            String repoFullName = payload.getRepository().getFullName();
            String commitHash = change.getNewBranch().getTarget().getHash();
            String commitMessage = change.getNewBranch().getTarget().getMessage();
            String authorDisplayName = payload.getActor().getDisplayName();
            String authorUuid = payload.getActor().getUuid();

            log.info("Processing push event: commit={}, repo={}, author={}",
                    commitHash.substring(0, 7), repoFullName, authorDisplayName);

            RepositoryDto repoDto = repositoryService.getByFullName(repoFullName, configUsername);
            AiModel aiModel = repoDto.aiModel();
            String aiName = aiModel != null ? aiModel.getAi().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
            String modelName = aiModel != null ? aiModel.getModel() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
            List<String> aspects = (repoDto.reviewAspects() != null && !repoDto.reviewAspects().isEmpty())
                    ? repoDto.reviewAspects()
                    : StringConstants.DEFAULT_ASPECTS;

            CompletableFuture.runAsync(() -> {

                try {
                    processPushReview(
                            payload,
                            configUser,
                            configUsername,
                            repoFullName,
                            commitHash,
                            commitMessage,
                            authorDisplayName,
                            authorUuid,
                            aiName,
                            modelName,
                            aspects
                    );
                } catch (Exception e) {
                    log.error("Async push review failed for commit {} in {}: {}",
                            commitHash.substring(0, 7), repoFullName, e.getMessage(), e);
                    sendWsUpdate(configUsername, Map.of(
                            StringConstants.STAGE_KEY, "Error",
                            "error", e.getMessage()));
                }
            });

            return ResponseEntity.ok("Push event accepted – processing async");

        } catch (Exception e) {
            log.error("Failed to parse push event: {}", e.getMessage(), e);
            return ResponseEntity.ok("Push event ignored due to parsing error");
        }
    }

    private ResponseEntity<String> handlePullRequestEvent(
            Map<String, Object> rawPayload,
            User configUser,
            String configUsername) {

        try {
            BitbucketPullRequestPayload payload = objectMapper.convertValue(rawPayload, BitbucketPullRequestPayload.class);

            if (payload == null || payload.getPullRequest() == null || payload.getRepository() == null) {
                log.warn("Invalid webhook payload: missing pullRequest or repository");
                return ResponseEntity.ok("Invalid PR event ignored");
            }

            BitbucketPullRequestPayload.PullRequest pr = payload.getPullRequest();
            BitbucketPullRequestPayload.Author author = pr.getAuthor();
            String authorUuid = author != null ? author.getUuid() : null;
            String authorDisplayName = author != null
                    ? Optional.ofNullable(author.getDisplayName()).orElse("Unknown")
                    : "Unknown";

            String repoFullName = payload.getRepository().getFullName();

            RepositoryDto repoDto = repositoryService.getByFullName(repoFullName, configUsername);
            AiModel aiModel = repoDto.aiModel();
            String aiName = aiModel != null ? aiModel.getAi().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
            String modelName = aiModel != null ? aiModel.getModel() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
            List<String> aspects = (repoDto.reviewAspects() != null && !repoDto.reviewAspects().isEmpty())
                    ? repoDto.reviewAspects()
                    : StringConstants.DEFAULT_ASPECTS;

            CompletableFuture.runAsync(() -> {
                try {
                    processPullRequestReview(
                            payload,
                            configUser,
                            configUsername,
                            repoFullName,
                            authorDisplayName,
                            authorUuid,
                            pr,
                            aiName,
                            modelName,
                            aspects
                    );
                } catch (Exception e) {
                    log.error("Async review failed for PR #{} in {}: {}", pr.getId(), repoFullName, e.getMessage(), e);
                    sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Error", "error", e.getMessage()));
                }
            });

            return ResponseEntity.ok("Pull request event accepted – processing async");

        } catch (Exception e) {
            log.error("Failed to parse PR event: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body("Invalid PR payload");
        }
    }

    @Transactional
    protected void processPushReview(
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
            List<String> effectiveAspects) {

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "Processing commit " + commitHash.substring(0, 7)));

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
                codeReviewService.reviewFiles(configUsername,files, aiType, modelName, effectiveAspects,false);

        RepositoryEntity repoEntity = repositoryService.getRepositoryEntityByFullName(repoFullName, configUsername);

        if (!reviewResult.isSuccess()) {
            log.error("Review failed for commit {} in {}: {}",
                    commitHash.substring(0, 7), repoFullName, reviewResult.getGeneralFeedback());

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
                    FeedbackStatus.FAILED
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
                commitHash.substring(0, 7),
                commitMessage.trim(),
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
                FeedbackStatus.COMPLETED
        );
        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "Done",
                "status", "Done",
                "commit", commitHash.substring(0, 7),
                "repo", repoFullName
        ));
    }

    @Transactional
    protected void processPullRequestReview(
            BitbucketPullRequestPayload payload,
            User configUser,
            String configUsername,
            String repoFullName,
            String authorDisplayName,
            String authorUuid,
            BitbucketPullRequestPayload.PullRequest pr,
            String aiType,
            String modelName,
            List<String> effectiveAspects) {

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
                    codeReviewService.reviewFiles(configUsername ,files, aiType, modelName, effectiveAspects,true);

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
                        FeedbackStatus.FAILED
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

            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Posting inline comments"));
            for (InlineComment inline : reviewResult.getInlineComments()) {
                bitbucketService.postInlineCommentToPullRequest(payload, inline, configUsername);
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
                    FeedbackStatus.COMPLETED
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
                    FeedbackStatus.FAILED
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
        String[] lines = feedback.split("\\r?\\n");
        Pattern numPattern = Pattern.compile("\\b(\\d{1,3})\\b");

        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].toLowerCase();
            if (line.contains("rate")) {
                if (i + 1 < lines.length) {
                    String next = lines[i + 1].trim();
                    try {
                        return clampRate(Integer.parseInt(next.replaceAll("\\D", "")));
                    } catch (NumberFormatException ignored) {}
                }
                Matcher m = numPattern.matcher(line);
                if (m.find()) return clampRate(Integer.parseInt(m.group(1)));
            }
        }

        Matcher m = numPattern.matcher(feedback);
        int last = 0;
        while (m.find()) last = Integer.parseInt(m.group(1));
        return clampRate(last);
    }

    private int clampRate(int rate) {
        return Math.max(0, Math.min(100, rate));
    }
}