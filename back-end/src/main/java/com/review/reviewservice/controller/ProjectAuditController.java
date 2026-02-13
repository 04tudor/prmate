package com.review.reviewservice.controller;

import com.review.reviewservice.service.ProjectAuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/repositories")
@RequiredArgsConstructor
public class ProjectAuditController {

    private final ProjectAuditService projectAuditService;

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

    /**
     * Perform an asynchronous project audit
     */
    @PostMapping("/{repoId}/audit")
    public ResponseEntity<Map<String, Object>> auditProject(
            @PathVariable Long repoId,
            @RequestParam(required = false) String branch,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String username = getCurrentUsername(oauthUser);

        projectAuditService.auditProjectAsync(repoId, branch, username);

        return ResponseEntity.accepted().body(Map.of(
                "message", "Project audit started",
                "repoId", repoId,
                "status", "PROCESSING"
        ));
    }
}