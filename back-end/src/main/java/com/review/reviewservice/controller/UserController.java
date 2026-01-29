package com.review.reviewservice.controller;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.dto.UserDto;
import com.review.reviewservice.model.entity.*;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.model.repository.UserRepository;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.WebhookTokenRepository;
import com.review.reviewservice.service.FeedbackService;
import com.review.reviewservice.service.UserService;
import com.review.reviewservice.service.WebhookTokenService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;


@Slf4j
@RestController
@RequestMapping("/user")
public class UserController {

    private final UserRepository userRepository;
    private final AiModelRepository aiModelRepository;
    private final WebhookTokenRepository webhookTokenRepository;
    private final FeedbackRepository feedbackRepository;
    private final FeedbackService feedbackService;
    private final UserService userService;
    private final WebhookTokenService webhookTokenService;

    @Autowired
    public UserController(UserRepository userRepository,
                          AiModelRepository aiModelRepository,
                          WebhookTokenRepository webhookTokenRepository,
                          FeedbackRepository feedbackRepository,
                          FeedbackService feedbackService,
                          UserService userService,
                          WebhookTokenService webhookTokenService) {
        this.userRepository = userRepository;
        this.aiModelRepository = aiModelRepository;
        this.webhookTokenRepository = webhookTokenRepository;
        this.feedbackRepository = feedbackRepository;
        this.feedbackService = feedbackService;
        this.userService = userService;
        this.webhookTokenService=webhookTokenService;
    }

    @GetMapping
    public UserDto getCurrentUser(@AuthenticationPrincipal OAuth2User oauthUser) {
        String username = getCurrentUsername(oauthUser);
        return userService.getByUsername(username);
    }


    @PostMapping("/ai")
    public ResponseEntity<Map<String, String>> setAiPreference(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestParam String ai,
            @RequestParam String model) {

        String username = getCurrentUsername(oauthUser);
        log.info("setAiPreference called | username={} | ai='{}' | model='{}'", username, ai, model);

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, StringConstants.USER_NOT_FOUND + username));

        Optional<AiModel> aiModelOpt = aiModelRepository.findByAiIgnoreCaseAndModelIgnoreCase(ai, model);
        if (aiModelOpt.isEmpty()) {
            log.warn("AI model NOT FOUND for ai={} model={}", ai, model);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "AI model not found for ai: " + ai + " and model: " + model);
        }

        AiModel aiModel = aiModelOpt.get();
        userService.updatePreferredAiModel(user.getUsername(), aiModel.getId());

        return ResponseEntity.ok(Map.of(
                "message", "AI preference updated successfully",
                "ai", ai,
                "model", model
        ));
    }

    /**
     * ON  — Activează tokenul sau selectează unul deja activ
     */
    @PostMapping("/webhook-token")
    public ResponseEntity<Map<String, String>> enableWebhookToken(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, StringConstants.USER_NOT_FOUND + username));

        WebhookToken token = webhookTokenService.getOrCreateActiveToken(user);

        return ResponseEntity.ok(Map.of("token", token.getToken()));
    }



    /** OFF — Dezactivează tokenul */
    @DeleteMapping("/webhook-token")
    public ResponseEntity<Void> disableWebhookToken(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, StringConstants.USER_NOT_FOUND + username));

        webhookTokenService.deactivateAll(user);
        return ResponseEntity.noContent().build();
    }


    /** Verifică tokenul webhook activ */
    @GetMapping("/webhook-token")
    public ResponseEntity<Map<String, String>> getActiveWebhookToken(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, StringConstants.USER_NOT_FOUND + username));

        return webhookTokenRepository.findByUserAndActiveTrue(user)
                .map(t -> ResponseEntity.ok(Map.of("token", t.getToken())))
                .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping("/webhook-token/activate")
    public ResponseEntity<Map<String, String>> activateWebhookToken(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestParam String token) {

        String username = getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, StringConstants.USER_NOT_FOUND + username));

        WebhookToken wt = webhookTokenService.activateSpecificToken(token, user);

        return ResponseEntity.ok(Map.of("token", wt.getToken()));
    }
    @DeleteMapping("/webhook-token/inactive")
    public ResponseEntity<Map<String, Object>> deleteAllInactiveWebhookTokens(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, StringConstants.USER_NOT_FOUND + username));

        int deleted = webhookTokenService.deleteAllInactive(user);

        Map<String, Object> body = new HashMap<>();
        body.put("success", true);
        body.put("deletedCount", deleted);
        body.put("message", deleted == 0
                ? "No inactive webhook tokens found to delete."
                : deleted + "inactive webhook tokens have been deleted");

        return ResponseEntity.ok(body);
    }


    @GetMapping("/feedbacks")
    public ResponseEntity<Map<String, Object>> getMyFeedbacks(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        String username = getCurrentUsername(oauthUser);

        Map<String, Object> response = feedbackService.getByUserPaginated(username, page, size);

        return ResponseEntity.ok(response);
    }

    @GetMapping("/feedbacks/metadata")
    public ResponseEntity<Map<String, Object>> getFeedbacksMetadata(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);

        Map<String, Object> metadata = feedbackService.getFeedbacksMetadata(username);

        return ResponseEntity.ok(metadata);
    }

    @GetMapping("/repositories")
    public ResponseEntity<List<String>> getMyFeedbackRepositories(@AuthenticationPrincipal OAuth2User oauthUser) {
        String username = getCurrentUsername(oauthUser);
        List<String> repos = feedbackRepository.findDistinctRepoFullNamesByReviewedByUsername(username);
        return ResponseEntity.ok(repos);
    }

    @GetMapping("/my-feedbacks/repo/{repoFullName}")
    public ResponseEntity<List<FeedbackDto>> getMyFeedbacksByRepo(
            @PathVariable String repoFullName,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String currentUsername = getCurrentUsername(oauthUser);

        List<FeedbackDto> feedbacks = feedbackService.getByRepositoryAndPrAuthor(
                repoFullName, currentUsername);



        return ResponseEntity.ok(feedbacks);
    }

    private String getCurrentUsername(OAuth2User oauthUser) {
        if (oauthUser == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"No authenticated user ");
        }
        String username = oauthUser.getAttribute(StringConstants.USERNAME_KEY);
        if (username == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"The attribute 'username' is missing.");
        }
        return username;
    }

}