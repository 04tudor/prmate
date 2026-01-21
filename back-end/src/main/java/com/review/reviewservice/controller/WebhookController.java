package com.review.reviewservice.controller;

import com.review.reviewservice.dto.BitbucketWebhookPayload;
import com.review.reviewservice.dto.FileData;
import com.review.reviewservice.dto.InlineComment;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.WebhookToken;
import com.review.reviewservice.model.repository.UserRepository;
import com.review.reviewservice.model.repository.WebhookTokenRepository;
import com.review.reviewservice.service.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@RestController
@RequestMapping("/webhook")
public class WebhookController {

    private final BitbucketService bitbucketService;
    private final CodeReviewService codeReviewService;
    private final FeedbackService feedbackService;
    private final UserRepository userRepository;
    private final WebhookTokenRepository webhookTokenRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private static final String WEBSOCKET_DESTINATION = "/topic/feedback/";
    private static final String STAGE_PREFIX = "stage";

    @Autowired
    public WebhookController(BitbucketService bitbucketService, CodeReviewService codeReviewService,
                             FeedbackService feedbackService,
                             UserRepository userRepository, WebhookTokenRepository webhookTokenRepository, SimpMessagingTemplate messagingTemplate) {
        this.bitbucketService = bitbucketService;
        this.codeReviewService = codeReviewService;
        this.feedbackService = feedbackService;
        this.userRepository = userRepository;
        this.webhookTokenRepository = webhookTokenRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @PostMapping("/bitbucket/{token}")
    public ResponseEntity<String> receiveWebhook(
            @PathVariable String token,
            @RequestBody BitbucketWebhookPayload payload) {

        WebhookToken wt = webhookTokenRepository.findByTokenAndActiveTrue(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token invalid sau inactiv"));


        if (payload == null || payload.getPullRequest() == null) {
            log.warn("Webhook ignorat: payload null sau lipsă pullRequest");
            return ResponseEntity.ok("Ignored - missing pullRequest or invalid payload");
        }


        BitbucketWebhookPayload.PullRequest pr = payload.getPullRequest();


        BitbucketWebhookPayload.Author author = pr.getAuthor();
        String authorUuid = (author != null) ? author.getUuid() : null;
        String authorDisplayName = (author != null)
                ? Optional.ofNullable(author.getDisplayName()).orElse("Unknown Author")
                : "Unknown Author";

        if (authorUuid == null) {
            log.warn("Autor lipsă în PR #{} - continuăm cu fallback", pr.getId());
        }


        User configUser = wt.getUser();
        String configUsername = configUser.getUsername();

        AiModel aiModel = configUser.getAiModel();
        String ai = Optional.ofNullable(aiModel)
                .map(AiModel::getAi)
                .map(String::toLowerCase)
                .orElse("chatgpt");

        String model = Optional.ofNullable(aiModel)
                .map(AiModel::getModel)
                .orElse("gpt-4o-mini");


        ResponseEntity<String> fastResponse = ResponseEntity.ok("Webhook received – processing async");

        CompletableFuture.runAsync(() -> {
            try {
                processReview(payload, configUser, configUsername, ai, model, authorDisplayName, authorUuid);
            } catch (Exception e) {
                log.error("Eroare procesare async PR #{}: {}", pr.getId(), e.getMessage(), e);
                messagingTemplate.convertAndSend(
                        WEBSOCKET_DESTINATION + configUsername,
                        Map.of("stage", "Error", "error", e.getMessage())
                );
            }
        });

        return fastResponse;
    }

    private void processReview(BitbucketWebhookPayload payload, User configUser, String configUsername,
                               String ai, String model, String authorDisplayName, String authorUuid) {
        messagingTemplate.convertAndSend(
                WEBSOCKET_DESTINATION + configUsername,
                Map.of(STAGE_PREFIX, "Processing PR")
        );

        List<FileData> fetchedFiles = bitbucketService.getModifiedFiles(payload);

        messagingTemplate.convertAndSend(
                WEBSOCKET_DESTINATION + configUsername,
                Map.of(STAGE_PREFIX, "Files fetched")
        );

        messagingTemplate.convertAndSend(
                WEBSOCKET_DESTINATION + configUsername,
                Map.of(STAGE_PREFIX, "AI Code Analysis")
        );

        List<String> aspects = configUser.getReviewAspectsList();
        CodeReviewService.ReviewResult reviewResult = codeReviewService.reviewFiles(fetchedFiles, ai, model, aspects);

        String pureFeedback = reviewResult.getGeneralFeedback();

        if (pureFeedback != null && !pureFeedback.trim().isEmpty()) {
            Long prId = payload.getPullRequest().getId();
            String repoFullName = payload.getRepository().getFullName();
            int rate = extractRate(pureFeedback);

            LocalDateTime now = LocalDateTime.now();
            String formattedTime = now.format(DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm 'EET'"));

            String displayHeader = String.format("""
                    **AI Code Review Automat**  
                    Pentru: **@%s**  
                    Generat la: %s  
                    Model: %s (%s)
                    
                    ---
                    """,
                    authorDisplayName,
                    formattedTime,
                    ai.toUpperCase(),
                    model
            );

            String commentToPost = displayHeader + pureFeedback;

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + configUsername,
                    Map.of(STAGE_PREFIX, "Posting general feedback")
            );

            bitbucketService.postCommentToPullRequest(payload, commentToPost);

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + configUsername,
                    Map.of(STAGE_PREFIX, "Posting inline comments")
            );

            for (InlineComment inlineComment : reviewResult.getInlineComments()) {
                bitbucketService.postInlineCommentToPullRequest(payload, inlineComment);
            }

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + configUsername,
                    Map.of(STAGE_PREFIX, "Saving feedback")
            );

            feedbackService.save(
                    prId,
                    repoFullName,
                    pureFeedback,
                    model,
                    authorUuid,
                    authorDisplayName,
                    configUsername,
                    rate
            );

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + configUsername,
                    Map.of(STAGE_PREFIX, "Done", "status", "done", "prId", prId)
            );
        } else {
            log.warn("No valid feedback generated for PR #{}", payload.getPullRequest().getId());
        }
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
                        int rate = Integer.parseInt(next.replaceAll("\\D", ""));
                        return clampRate(rate);
                    } catch (NumberFormatException ignored) {
                        // Ignored because invalid rates are handled by fallback logic in the calling method
                    }
                }
                Matcher m = numPattern.matcher(lines[i]);
                if (m.find()) {
                    return clampRate(Integer.parseInt(m.group(1)));
                }
            }
        }

        Matcher m = numPattern.matcher(feedback);
        int last = 0;
        while (m.find()) {
            last = Integer.parseInt(m.group(1));
        }
        return clampRate(last);
    }

    private int clampRate(int rate) {
        if (rate <= 0) return 0;
        return Math.min(100, rate);
    }

}