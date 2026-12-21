package com.review.reviewservice.controller;

import com.review.reviewservice.service.review.ProjectAuditService;
import com.review.reviewservice.util.AuthenticationHelper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/repositories")
@RequiredArgsConstructor
public class ProjectAuditController {

    private final ProjectAuditService projectAuditService;
    private final AuthenticationHelper authHelper;

    /**
     * Perform an asynchronous project audit
     */
    @PostMapping("/{repoId}/audit")
    public ResponseEntity<Map<String, Object>> auditProject(
            @PathVariable Long repoId,
            @RequestParam(required = false) String branch,
            @RequestParam(required = false) String ai,
            @RequestParam(required = false) String model,
            Authentication authentication,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String username = authHelper.getCurrentUsername(oauthUser);
        String registrationId = authHelper.getCurrentRegistrationId(authentication, oauthUser);

        projectAuditService.auditProjectAsync(repoId, branch, username, ai, model, registrationId);

        return ResponseEntity.accepted().body(Map.of(
                "message", "Project audit started",
                "repoId", repoId,
                "status", "PROCESSING"
        ));
    }
}