package com.review.reviewservice.controller;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.BitbucketWebhookPayload;
import com.review.reviewservice.dto.FileData;
import com.review.reviewservice.dto.InlineComment;
import com.review.reviewservice.dto.RepositoryDto;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.WebhookToken;
import com.review.reviewservice.model.repository.WebhookTokenRepository;
import com.review.reviewservice.service.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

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

    @PostMapping("/bitbucket/{token}")
    public ResponseEntity<String> receiveWebhook(
            @PathVariable String token,
            @RequestBody BitbucketWebhookPayload payload) {

        WebhookToken wt = webhookTokenRepository.findByTokenAndActiveTrue(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Invalid or inactive token"));

        if (payload == null || payload.getPullRequest() == null || payload.getRepository() == null) {
            log.warn("Invalid webhook payload: missing pullRequest or repository");
            return ResponseEntity.badRequest().body("Invalid payload");
        }

        User configUser = wt.getUser();
        String configUsername = configUser.getUsername();

        BitbucketWebhookPayload.PullRequest pr = payload.getPullRequest();
        BitbucketWebhookPayload.Author author = pr.getAuthor();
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

        ResponseEntity<String> fastResponse = ResponseEntity.ok("Webhook accepted – processing async");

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

        return fastResponse;
    }

    @Transactional
    protected void processPullRequestReview(BitbucketWebhookPayload payload,
                                            User configUser,
                                            String configUsername,
                                            String repoFullName,
                                            String authorDisplayName,
                                            String authorUuid,
                                            BitbucketWebhookPayload.PullRequest pr,
                                            String aiType,
                                            String modelName,
                                            List<String> effectiveAspects) {

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Processing PR #" + pr.getId()));

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Fetching modified files"));
        List<FileData> files = bitbucketService.getModifiedFiles(payload, configUsername);

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "AI analyzing code",
                "aspectsCount", effectiveAspects.size(),
                "aiModel", aiType + " / " + modelName
        ));

        CodeReviewService.ReviewResult reviewResult =
                codeReviewService.reviewFiles(files, aiType, modelName, effectiveAspects);

        String generalFeedback = reviewResult.getGeneralFeedback();
        if (generalFeedback == null || generalFeedback.trim().isEmpty()) {
            log.warn("No meaningful feedback generated for PR #{} in {}", pr.getId(), repoFullName);
            sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "No feedback generated"));
            return;
        }

        Long prId = pr.getId();
        int rate = extractRate(generalFeedback);

        LocalDateTime now = LocalDateTime.now();
        String formattedTime = now.format(StringConstants.TIME_FMT);

        String header = String.format("""
                **AI Code Review Automat**  
                Pentru: **@%s**  
                Generat la: %s  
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

        sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Saving feedback "));

        RepositoryEntity repoEntity = repositoryService.getRepositoryEntityByFullName(repoFullName, configUsername);

        feedbackService.save(
                prId,
                repoEntity,
                generalFeedback,
                modelName,
                authorUuid,
                authorDisplayName,
                configUsername,
                rate
        );

        sendWsUpdate(configUsername, Map.of(
                StringConstants.STAGE_KEY, "Done",
                "status", "Done",
                "prId", prId,
                "repo", repoFullName
        ));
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