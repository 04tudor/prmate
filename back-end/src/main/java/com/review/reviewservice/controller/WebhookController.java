package com.review.reviewservice.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.*;
import com.review.reviewservice.dto.ai.AiModelDto;
import com.review.reviewservice.dto.bitbucket.BitbucketPullRequestPayload;
import com.review.reviewservice.dto.bitbucket.BitbucketPushPayload;

import com.review.reviewservice.exceptions.ResourceNotFoundException;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.WebhookToken;
import com.review.reviewservice.model.repository.WebhookTokenRepository;
import com.review.reviewservice.service.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;


@Slf4j
@RestController
@RequestMapping("/webhook")
@RequiredArgsConstructor
public class WebhookController {

    private final RepositoryService repositoryService;
    private final WebhookTokenRepository webhookTokenRepository;
    private final ObjectMapper objectMapper;
    private final WebhookProcessService webhookProcessService;
    private final SimpMessagingTemplate messagingTemplate;

    @PostMapping("/bitbucket/{token}")
    public ResponseEntity<String> receiveWebhook(
            @PathVariable String token,
            @RequestBody Map<String, Object> rawPayload) {

        WebhookToken wt = webhookTokenRepository.findByTokenAndActiveTrue(token, LocalDateTime.now())
                .orElseThrow(() -> new ResourceNotFoundException("Invalid or inactive token"));

        User configUser = wt.getUser();
        String configUsername = configUser.getUsername();

        if (rawPayload.containsKey("push")) {
            RepositoryDto repoDto = getRepoDtoFromPayload(rawPayload, configUsername);
            if (repoDto == null) {
                log.warn("Push webhook ignored because repository configuration could not be resolved");
                return ResponseEntity.ok("Push webhook ignored - repository configuration unavailable");
            }
            if (!repoDto.reviewEnabled() || !repoDto.pushReviewEnabled()) {
                log.info("Push review disabled for repo, skipping");
                return ResponseEntity.ok("Push review disabled");
            }
            return handlePushEvent(rawPayload, configUser, configUsername, repoDto.inlineCommentsEnabled());
        }

        if (rawPayload.containsKey("pullrequest")) {
            RepositoryDto repoDto = getRepoDtoFromPayload(rawPayload, configUsername);
            if (repoDto == null) {
                log.warn("PR webhook ignored because repository configuration could not be resolved");
                return ResponseEntity.ok("PR webhook ignored - repository configuration unavailable");
            }
            if (!repoDto.reviewEnabled() || !repoDto.prReviewEnabled()) {
                log.info("PR review disabled for repo, skipping");
                return ResponseEntity.ok("PR review disabled");
            }
            return handlePullRequestEvent(rawPayload, configUser, configUsername, repoDto.inlineCommentsEnabled());
        }

        log.warn("Unknown webhook event type");
        return ResponseEntity.ok("Event type not supported");
    }

    @PostMapping("/github/{token}")
    public ResponseEntity<String> receiveGithubWebhook(
            @PathVariable String token,
            @RequestHeader(value = "X-GitHub-Event", required = false) String event,
            @RequestBody Map<String, Object> rawPayload) {

        WebhookToken wt = webhookTokenRepository.findByTokenAndActiveTrue(token, LocalDateTime.now())
                .orElseThrow(() -> new ResourceNotFoundException("Invalid or inactive token"));

        User configUser = wt.getUser();
        String configUsername = configUser.getUsername();

        String repoFullName = extractRepoFullName(rawPayload);
        if (repoFullName == null || repoFullName.isBlank()) {
            return ResponseEntity.ok("Event ignored - repository not found");
        }

        RepositoryDto repoDto = getRepoDtoFromPayload(rawPayload, configUsername);
        if (repoDto == null) {
            log.warn("GitHub webhook ignored because repository configuration could not be resolved");
            return ResponseEntity.ok("GitHub webhook ignored - repository configuration unavailable");
        }

        if ("push".equals(event)) {
            if (!repoDto.reviewEnabled() || !repoDto.pushReviewEnabled()) {
                log.info("Push review disabled for repo, skipping");
                return ResponseEntity.ok("Push review disabled");
            }
            return handleGithubPushEvent(rawPayload, configUser, configUsername, repoFullName, repoDto.inlineCommentsEnabled());
        }

        if ("pull_request".equals(event)) {
            if (!repoDto.reviewEnabled() || !repoDto.prReviewEnabled()) {
                log.info("PR review disabled for repo, skipping");
                return ResponseEntity.ok("PR review disabled");
            }
            return handleGithubPullRequestEvent(rawPayload, configUser, configUsername, repoFullName, repoDto.inlineCommentsEnabled());
        }

        return ResponseEntity.ok("Event type not supported");
    }

    private ResponseEntity<String> handlePushEvent(
            Map<String, Object> rawPayload,
            User configUser,
            String configUsername,
            boolean includeInlineComments) {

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

            if (payload.getRepository() == null || payload.getRepository().getFullName() == null
                    || change.getNewBranch().getTarget() == null || change.getNewBranch().getTarget().getHash() == null
                    || payload.getActor() == null) {
                log.warn("Ignoring malformed Bitbucket push event with missing repository, actor, or target data");
                return ResponseEntity.ok("Malformed push event ignored");
            }

            String repoFullName = payload.getRepository().getFullName();
            String commitHash = change.getNewBranch().getTarget().getHash();
            String commitMessage = Optional.ofNullable(change.getNewBranch().getTarget().getMessage()).orElse("");
            String authorDisplayName = Optional.ofNullable(payload.getActor().getDisplayName()).orElse("Unknown");
            String authorUuid = Optional.ofNullable(payload.getActor().getUuid()).orElse("");

            log.info("Processing push event: commit={}, repo={}, author={}",
                    commitHash.substring(0, Math.min(commitHash.length(), 7)), repoFullName, authorDisplayName);

            RepositoryDto repoDto = repositoryService.getByFullName(repoFullName, configUsername);
            AiModelDto aiModelDto = repoDto.aiModelDto();
            String aiName = aiModelDto != null ? aiModelDto.ai().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
            String modelName = aiModelDto != null ? aiModelDto.model() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
            List<String> aspects = (repoDto.reviewAspects() != null && !repoDto.reviewAspects().isEmpty())
                    ? repoDto.reviewAspects()
                    : StringConstants.DEFAULT_ASPECTS;

            CompletableFuture.runAsync(() -> {

                try {
                    webhookProcessService.processPushReview(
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
                    aspects,
                    includeInlineComments
                    );
                } catch (Exception e) {
                    log.error("Async push review failed for commit {} in {}: {}",
                            commitHash.substring(0, Math.min(commitHash.length(), 7)), repoFullName, e.getMessage(), e);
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
            String configUsername,
            boolean includeInlineComments) {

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
            AiModelDto aiModelDto = repoDto.aiModelDto();
            String aiName = aiModelDto != null ? aiModelDto.ai().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
            String modelName = aiModelDto != null ? aiModelDto.model() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
            List<String> aspects = (repoDto.reviewAspects() != null && !repoDto.reviewAspects().isEmpty())
                    ? repoDto.reviewAspects()
                    : StringConstants.DEFAULT_ASPECTS;

            CompletableFuture.runAsync(() -> {
                try {
                    webhookProcessService.processPullRequestReview(
                            payload,
                            configUser,
                            configUsername,
                            repoFullName,
                            authorDisplayName,
                            authorUuid,
                            pr,
                            aiName,
                            modelName,
                            aspects,
                            includeInlineComments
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

    @SuppressWarnings("unchecked")
    private ResponseEntity<String> handleGithubPushEvent(
            Map<String, Object> rawPayload,
            User configUser,
            String configUsername,
            String repoFullName,
            boolean includeInlineComments) {

        try {
            if (Boolean.TRUE.equals(rawPayload.get("deleted"))) {
                log.info("Ignoring GitHub branch deletion event");
                return ResponseEntity.ok("Branch deletion ignored");
            }

            String commitHash = (String) rawPayload.get("after");
            if (commitHash == null || commitHash.isBlank() || commitHash.matches("0+")) {
                return ResponseEntity.ok("Push event ignored - no commit hash");
            }

            Map<String, Object> headCommit = (Map<String, Object>) rawPayload.get("head_commit");
            String commitMessage = headCommit != null ? String.valueOf(headCommit.getOrDefault("message", "")) : "";

            Map<String, Object> sender = (Map<String, Object>) rawPayload.get("sender");
            String authorDisplayName = sender != null ? String.valueOf(sender.getOrDefault("login", "Unknown")) : "Unknown";
            String authorUuid = sender != null ? String.valueOf(sender.getOrDefault("id", "")) : "";

            RepositoryDto repoDto = repositoryService.getByFullName(repoFullName, configUsername);
            AiModelDto aiModelDto = repoDto.aiModelDto();
            String aiName = aiModelDto != null ? aiModelDto.ai().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
            String modelName = aiModelDto != null ? aiModelDto.model() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
            List<String> aspects = (repoDto.reviewAspects() != null && !repoDto.reviewAspects().isEmpty())
                    ? repoDto.reviewAspects()
                    : StringConstants.DEFAULT_ASPECTS;

            CompletableFuture.runAsync(() -> {
                try {
                    webhookProcessService.processGithubPushReview(
                            configUser,
                            configUsername,
                            repoFullName,
                            commitHash,
                            commitMessage,
                            authorDisplayName,
                            authorUuid,
                            aiName,
                            modelName,
                            aspects,
                            includeInlineComments
                    );
                } catch (Exception e) {
                    log.error("Async GitHub push review failed for commit {} in {}: {}",
                            commitHash.substring(0, Math.min(commitHash.length(), 7)), repoFullName, e.getMessage(), e);
                    sendWsUpdate(configUsername, Map.of(
                            StringConstants.STAGE_KEY, "Error",
                            "error", e.getMessage()));
                }
            });

            return ResponseEntity.ok("Push event accepted - processing async");
        } catch (Exception e) {
            log.error("Failed to parse GitHub push event: {}", e.getMessage(), e);
            return ResponseEntity.ok("Push event ignored due to parsing error");
        }
    }

    @SuppressWarnings("unchecked")
    private ResponseEntity<String> handleGithubPullRequestEvent(
            Map<String, Object> rawPayload,
            User configUser,
            String configUsername,
            String repoFullName,
            boolean includeInlineComments) {
        try {
            String action = String.valueOf(rawPayload.getOrDefault("action", ""));
            if (!Set.of("opened", "reopened", "synchronize").contains(action)) {
                return ResponseEntity.ok("PR action ignored");
            }

            Object numberObj = rawPayload.get("number");
            if (!(numberObj instanceof Number number)) {
                return ResponseEntity.ok("PR event ignored - invalid number");
            }
            long prId = number.longValue();

            Map<String, Object> pullRequest = (Map<String, Object>) rawPayload.get("pull_request");
            Map<String, Object> user = pullRequest != null ? (Map<String, Object>) pullRequest.get("user") : null;

            String authorDisplayName = user != null ? String.valueOf(user.getOrDefault("login", "Unknown")) : "Unknown";
            String authorUuid = user != null ? String.valueOf(user.getOrDefault("id", "")) : "";

            RepositoryDto repoDto = repositoryService.getByFullName(repoFullName, configUsername);
            AiModelDto aiModelDto = repoDto.aiModelDto();
            String aiName = aiModelDto != null ? aiModelDto.ai().toLowerCase() : StringConstants.DEFAULT_REPOSITORY_AI_NAME;
            String modelName = aiModelDto != null ? aiModelDto.model() : StringConstants.DEFAULT_REPOSITORY_AI_MODEL;
            List<String> aspects = (repoDto.reviewAspects() != null && !repoDto.reviewAspects().isEmpty())
                    ? repoDto.reviewAspects()
                    : StringConstants.DEFAULT_ASPECTS;

            CompletableFuture.runAsync(() -> {
                try {
                    webhookProcessService.processGithubPullRequestReview(
                            configUser,
                            configUsername,
                            repoFullName,
                            authorDisplayName,
                            authorUuid,
                            prId,
                            aiName,
                            modelName,
                            aspects,
                            includeInlineComments
                    );
                } catch (Exception e) {
                    log.error("Async GitHub review failed for PR #{} in {}: {}", prId, repoFullName, e.getMessage(), e);
                    sendWsUpdate(configUsername, Map.of(StringConstants.STAGE_KEY, "Error", "error", e.getMessage()));
                }
            });

            return ResponseEntity.ok("Pull request event accepted - processing async");

        } catch (Exception e) {
            log.error("Failed to parse GitHub PR event: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body("Invalid PR payload");
        }
    }

    @SuppressWarnings("unchecked")
    private RepositoryDto getRepoDtoFromPayload(Map<String, Object> rawPayload, String configUsername) {
        try {
            Map<String, Object> repo = (Map<String, Object>) rawPayload.get("repository");
            if (repo == null) return null;
            String fullName = (String) repo.get("full_name");
            return fullName != null ? repositoryService.getByFullName(fullName, configUsername) : null;
        } catch (Exception e) {
            log.warn("Could not fetch repo config for event filtering: {}", e.getMessage());
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    private String extractRepoFullName(Map<String, Object> rawPayload) {
        try {
            Map<String, Object> repo = (Map<String, Object>) rawPayload.get("repository");
            if (repo == null) {
                return null;
            }
            Object fullName = repo.get("full_name");
            return fullName != null ? String.valueOf(fullName) : null;
        } catch (Exception e) {
            return null;
        }
    }

    private void sendWsUpdate(String username, Map<String, Object> payload) {
        messagingTemplate.convertAndSend(StringConstants.WS_DEST + username, payload);
    }
}