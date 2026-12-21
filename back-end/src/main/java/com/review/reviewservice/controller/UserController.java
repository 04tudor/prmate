package com.review.reviewservice.controller;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.UserDto;
import com.review.reviewservice.exceptions.BadRequestException;
import com.review.reviewservice.exceptions.ResourceNotFoundException;
import com.review.reviewservice.model.entity.*;
import com.review.reviewservice.model.repository.UserRepository;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.WebhookTokenRepository;
import com.review.reviewservice.service.UserService;
import com.review.reviewservice.service.WebhookTokenService;
import com.review.reviewservice.util.AuthenticationHelper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;

import java.util.*;


@Slf4j
@RestController
@RequestMapping("/user")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final AiModelRepository aiModelRepository;
    private final WebhookTokenRepository webhookTokenRepository;
    private final UserService userService;
    private final WebhookTokenService webhookTokenService;
    private final AuthenticationHelper authHelper;

    @GetMapping
    public UserDto getCurrentUser(@AuthenticationPrincipal OAuth2User oauthUser) {
        String username = authHelper.getCurrentUsername(oauthUser);
        return userService.getByUsername(username);
    }


    @PostMapping("/ai")
    public ResponseEntity<Map<String, String>> setAiPreference(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestParam String ai,
            @RequestParam String model) {

        String username = authHelper.getCurrentUsername(oauthUser);
        log.info("setAiPreference called | username={} | ai='{}' | model='{}'", username, ai, model);

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException(StringConstants.USER_NOT_FOUND + username));

        Optional<AiModel> aiModelOpt = aiModelRepository.findByAiIgnoreCaseAndModelIgnoreCase(ai, model);
        if (aiModelOpt.isEmpty()) {
            log.warn("AI model NOT FOUND for ai={} model={}", ai, model);
            throw new BadRequestException(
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

        String username = authHelper.getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException(
                        StringConstants.USER_NOT_FOUND + username));

        WebhookToken token = webhookTokenService.getOrCreateActiveToken(user);

        return ResponseEntity.ok(Map.of("token", token.getToken()));
    }



    /** OFF — Dezactivează tokenul */
    @DeleteMapping("/webhook-token")
    public ResponseEntity<Void> disableWebhookToken(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException(
                        StringConstants.USER_NOT_FOUND + username));

        webhookTokenService.deactivateAll(user);
        return ResponseEntity.noContent().build();
    }


    /** Verifică tokenul webhook activ */
    @GetMapping("/webhook-token")
    public ResponseEntity<Map<String, String>> getActiveWebhookToken(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException(
                        StringConstants.USER_NOT_FOUND + username));

        return webhookTokenRepository.findByUserAndActiveTrue(user)
                .map(t -> ResponseEntity.ok(Map.of("token", t.getToken())))
                .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping("/webhook-token/activate")
    public ResponseEntity<Map<String, String>> activateWebhookToken(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestParam String token) {

        String username = authHelper.getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException(
                        StringConstants.USER_NOT_FOUND + username));

        WebhookToken wt = webhookTokenService.activateSpecificToken(token, user);

        return ResponseEntity.ok(Map.of("token", wt.getToken()));
    }

    @DeleteMapping("/webhook-token/inactive")
    public ResponseEntity<Map<String, Object>> deleteAllInactiveWebhookTokens(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException(
                        StringConstants.USER_NOT_FOUND + username));

        int deleted = webhookTokenService.deleteAllInactive(user);

        Map<String, Object> body = new HashMap<>();
        body.put("success", true);
        body.put("deletedCount", deleted);
        body.put("message", deleted == 0
                ? "No inactive webhook tokens found to delete."
                : deleted + " inactive webhook tokens have been deleted");

        return ResponseEntity.ok(body);
    }

}