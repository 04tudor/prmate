package com.review.reviewservice.controller;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.SaveApiKeyRequest;
import com.review.reviewservice.dto.UserApiKeyDto;
import com.review.reviewservice.model.entity.UserApiKey.AiProvider;
import com.review.reviewservice.service.UserApiKeyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/settings/api-keys")
@RequiredArgsConstructor
public class UserApiKeyController {

    private final UserApiKeyService apiKeyService;

    @GetMapping
    public ResponseEntity<List<UserApiKeyDto>> getUserApiKeys(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = extractUsername(oauthUser);
        List<UserApiKeyDto> apiKeys = apiKeyService.getUserApiKeys(username);
        return ResponseEntity.ok(apiKeys);
    }

    @PostMapping
    public ResponseEntity<UserApiKeyDto> saveApiKey(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @Valid @RequestBody SaveApiKeyRequest request) {

        String username = extractUsername(oauthUser);
        UserApiKeyDto saved = apiKeyService.saveApiKey(username, request);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{provider}")
    public ResponseEntity<Void> deleteApiKey(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @PathVariable AiProvider provider) {

        String username = extractUsername(oauthUser);
        apiKeyService.deleteApiKey(username, provider);
        return ResponseEntity.noContent().build();
    }

    private String extractUsername(OAuth2User oauthUser) {
        if (oauthUser == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No authenticated user");
        }

        String username = oauthUser.getAttribute(StringConstants.USERNAME_KEY);
        if (username == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The attribute '" + StringConstants.USERNAME_KEY + "' is missing from the OAuth2 provider response"
            );
        }

        return username;
    }
}