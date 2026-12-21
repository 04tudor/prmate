package com.review.reviewservice.controller;

import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.service.review.ProjectAnalysisService;
import com.review.reviewservice.service.RepositoryService;
import com.review.reviewservice.service.scm.SourceControlServiceRouter;
import com.review.reviewservice.util.AuthenticationHelper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/repositories")
@RequiredArgsConstructor
public class ProjectAnalysisController {

    private final ProjectAnalysisService projectAnalysisService;
    private final SourceControlServiceRouter sourceControlServiceRouter;
    private final RepositoryService repositoryService;
    private final AuthenticationHelper authHelper;

    @PostMapping("/{repoId}/analyze")
    public ResponseEntity<Map<String, Object>> analyzeProject(
            @PathVariable Long repoId,
            @RequestParam(required = false) String branch,
            @RequestParam(required = false) String ai,
            @RequestParam(required = false) String model,
            Authentication authentication,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        String registrationId = authHelper.getCurrentRegistrationId(authentication, oauthUser);
        projectAnalysisService.analyzeProjectAsync(repoId, branch, username, ai, model, registrationId);

        return ResponseEntity.accepted().body(Map.of(
                "message", "Project analysis started",
                "repoId", repoId,
                "status", "PROCESSING"
        ));
    }

    @GetMapping("/{repoId}/branches")
    public ResponseEntity<List<String>> getRepositoryBranches(
            @PathVariable Long repoId,
            Authentication authentication,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = authHelper.getCurrentUsername(oauthUser);
        String registrationId = authHelper.getCurrentRegistrationId(authentication, oauthUser);

        try {
            RepositoryEntity repository = repositoryService.getRepositoryEntityById(repoId, username);
            String repoFullName = repository.getFullName();

            List<String> branches = sourceControlServiceRouter
                    .resolve(registrationId)
                    .getRepositoryBranches(repoFullName, username);

            return ResponseEntity.ok(branches);

        } catch (Exception e) {
            log.error("Failed to fetch branches for repository {}: {}", repoId, e.getMessage(), e);
            throw new CodeReviewServiceException(
                    "Failed to fetch repository branches: " + e.getMessage(), e);
        }
    }
}