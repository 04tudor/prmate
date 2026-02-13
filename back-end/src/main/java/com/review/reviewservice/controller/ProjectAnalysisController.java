package com.review.reviewservice.controller;

import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.service.BitbucketService;
import com.review.reviewservice.service.ProjectAnalysisService;
import com.review.reviewservice.service.RepositoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/repositories")
@RequiredArgsConstructor
public class ProjectAnalysisController {

    private final ProjectAnalysisService projectAnalysisService;
    private final BitbucketService bitbucketService;
    private final RepositoryService repositoryService;

    private String getCurrentUsername(OAuth2User oauthUser) {
        if (oauthUser == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No authenticated user");
        }
        String username = oauthUser.getAttribute("username");
        if (username == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The attribute 'username' is missing.");
        }
        return username;
    }

    @PostMapping("/{repoId}/analyze")
    public ResponseEntity<Map<String, Object>> analyzeProject(
            @PathVariable Long repoId,
            @RequestParam(required = false) String branch,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);

        projectAnalysisService.analyzeProjectAsync(repoId, branch, username);

        return ResponseEntity.accepted().body(Map.of(
                "message", "Project analysis started",
                "repoId", repoId,
                "status", "PROCESSING"
        ));
    }

    @GetMapping("/{repoId}/branches")
    public ResponseEntity<List<String>> getRepositoryBranches(
            @PathVariable Long repoId,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);

        try {
            RepositoryEntity repository = repositoryService.getRepositoryEntityById(repoId, username);
            String repoFullName = repository.getFullName();

            List<String> branches = bitbucketService.getRepositoryBranches(repoFullName, username);

            return ResponseEntity.ok(branches);

        } catch (Exception e) {
            log.error("Failed to fetch branches for repository {}: {}", repoId, e.getMessage(), e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to fetch repository branches: " + e.getMessage());
        }
    }
}