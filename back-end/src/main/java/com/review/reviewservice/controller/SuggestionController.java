package com.review.reviewservice.controller;

import com.review.reviewservice.dto.SuggestionCreateRequest;
import com.review.reviewservice.dto.SuggestionDto;
import com.review.reviewservice.model.entity.SuggestionVote.VoteType;
import com.review.reviewservice.service.SuggestionService;
import com.review.reviewservice.util.AuthenticationHelper;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/suggestions")
@RequiredArgsConstructor
public class SuggestionController {

    private final SuggestionService suggestionService;
    private final AuthenticationHelper authHelper;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getSuggestions(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        String currentUsername = oauthUser != null ? authHelper.getCurrentUsername(oauthUser) : null;
        return ResponseEntity.ok(suggestionService.getSuggestions(page, size, currentUsername));
    }

    @PostMapping
    public ResponseEntity<SuggestionDto> createSuggestion(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @Valid @RequestBody SuggestionCreateRequest request) {

        String username = authHelper.getCurrentUsername(oauthUser);
        SuggestionDto createdSuggestion = suggestionService.createSuggestion(username, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdSuggestion);
    }

    @PostMapping("/{id}/vote")
    public ResponseEntity<SuggestionDto> vote(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @PathVariable Long id,
            @RequestParam VoteType voteType) {

        String username = authHelper.getCurrentUsername(oauthUser);
        SuggestionDto updatedSuggestion = suggestionService.vote(id, username, voteType);
        return ResponseEntity.ok(updatedSuggestion);
    }
}