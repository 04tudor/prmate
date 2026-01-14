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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token inactive or not found"));

        if (wt.getExpiresAt() != null && wt.getExpiresAt().isBefore(LocalDateTime.now()))
            throw new ResponseStatusException(HttpStatus.GONE, "Token expired");

        String uuid = payload.getPullRequest().getAuthor().getUuid();
        User user = userRepository.findByBitbucketUuid(uuid)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + uuid));

        String username = user.getUsername();
        AiModel aiModel = user.getAiModel();
        String aiName = (aiModel != null) ? aiModel.getAi() : null;
        String modelName = (aiModel != null) ? aiModel.getModel() : null;


        ResponseEntity<String> fastResponse = ResponseEntity.ok("Webhook received – processing async");

        CompletableFuture.runAsync(() -> {
            try {
                processReview(payload, user, username, aiName, modelName);
            } catch (Exception e) {
                log.error("Async processing failed for PR #{}", payload.getPullRequest().getId(), e);
                messagingTemplate.convertAndSend(
                        WEBSOCKET_DESTINATION + username,
                        Map.of(STAGE_PREFIX, "Error", "error", e.getMessage())
                );
            }
        });

        return fastResponse;
    }

    private void processReview(BitbucketWebhookPayload payload, User user, String username,
                               String aiName, String modelName) {
        messagingTemplate.convertAndSend(
                WEBSOCKET_DESTINATION + username,
                Map.of(STAGE_PREFIX, "Processing PR")
        );

        List<FileData> fetchedFiles = bitbucketService.getModifiedFiles(payload,username);

        messagingTemplate.convertAndSend(
                WEBSOCKET_DESTINATION + username,
                Map.of(STAGE_PREFIX, "Files fetched")
        );

        String ai = Optional.ofNullable(aiName)
                .map(String::toLowerCase)
                .orElse("ChatGPT");
        String model = Optional.ofNullable(modelName)
                .orElse("gpt-4o");

        messagingTemplate.convertAndSend(
                WEBSOCKET_DESTINATION + username,
                Map.of(STAGE_PREFIX, "AI Code Analysis")
        );

        List<String> aspects = user.getReviewAspectsList();
        CodeReviewService.ReviewResult reviewResult = codeReviewService.reviewFiles(fetchedFiles, ai, model, aspects);
        String feedback = reviewResult.getGeneralFeedback();

        if (feedback != null && !feedback.trim().isEmpty()) {
            Long prId = payload.getPullRequest().getId();
            String repoFullName = payload.getRepository().getFullName();
            int rate = extractRate(feedback);

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + username,
                    Map.of(STAGE_PREFIX, "Posting general feedback")
            );
            bitbucketService.postCommentToPullRequest(payload, feedback,username);

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + username,
                    Map.of(STAGE_PREFIX, "Posting inline comments")
            );
            for (InlineComment inlineComment : reviewResult.getInlineComments()) {
                bitbucketService.postInlineCommentToPullRequest(payload, inlineComment,username);
            }

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + username,
                    Map.of(STAGE_PREFIX, "Saving feedback")
            );
            feedbackService.save(prId, user.getBitbucketUuid(), feedback, model, repoFullName, rate);

            messagingTemplate.convertAndSend(
                    WEBSOCKET_DESTINATION + username,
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