package com.review.reviewservice.controller;

import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.service.review.FeedbackRetryService;
import com.review.reviewservice.service.FeedbackService;
import com.review.reviewservice.util.AuthenticationHelper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/feedbacks")
@RequiredArgsConstructor
public class FeedbackController {

    private final FeedbackService feedbackService;
    private final FeedbackRetryService feedbackRetryService;
    private final FeedbackRepository feedbackRepository;
    private final AuthenticationHelper authHelper;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getMyFeedbacks(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String repository,
            @RequestParam(required = false) String author,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Long prId) {

        String username = authHelper.getCurrentUsername(oauthUser);
        Map<String, Object> response = feedbackService.getByUserPaginated(
                username, page, size, repository, author, type, prId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/metadata")
    public ResponseEntity<Map<String, Object>> getFeedbacksMetadata(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        Map<String, Object> metadata = feedbackService.getFeedbacksMetadata(username);
        return ResponseEntity.ok(metadata);
    }

    @GetMapping("/repositories")
    public ResponseEntity<List<String>> getMyFeedbackRepositories(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        List<String> repos = feedbackRepository.findDistinctRepoFullNamesByReviewedByUsername(username);
        return ResponseEntity.ok(repos);
    }

    @GetMapping("/repo/{repoFullName}")
    public ResponseEntity<List<FeedbackDto>> getMyFeedbacksByRepo(
            @PathVariable String repoFullName,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        List<FeedbackDto> feedbacks = feedbackService.getByRepositoryAndPrAuthor(
                repoFullName, username);
        return ResponseEntity.ok(feedbacks);
    }

    @PostMapping("/{feedbackId}/retry")
    public ResponseEntity<Map<String, String>> retryFailedFeedback(
            @PathVariable Long feedbackId,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        try {
            String username = authHelper.getCurrentUsername(oauthUser);
            log.info("Retry request received for feedback {} by user {}", feedbackId, username);

            feedbackRetryService.retryFailedFeedback(feedbackId, username);

            return ResponseEntity.ok(Map.of(
                    "message", "Retry started successfully",
                    "feedbackId", feedbackId.toString()
            ));
        } catch (IllegalArgumentException e) {
            log.warn("Retry rejected for feedback {}: {}", feedbackId, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            log.error("Unexpected error during retry for feedback {}: {}", feedbackId, e.getMessage(), e);
            return ResponseEntity.internalServerError().body(Map.of("error", "Internal server error"));
        }
    }
}