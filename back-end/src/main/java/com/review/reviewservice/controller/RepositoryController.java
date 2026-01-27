package com.review.reviewservice.controller;

import com.review.reviewservice.dto.RepositoryConfigDto;
import com.review.reviewservice.dto.RepositoryDto;
import com.review.reviewservice.service.RepositoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/repositories")
@RequiredArgsConstructor
public class RepositoryController {

    private final RepositoryService repositoryService;

    private String getCurrentUsername(OAuth2User oauthUser) {
        if (oauthUser == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"No authenticated user ");
        }
        String username = oauthUser.getAttribute("username");
        if (username == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"The attribute 'username' is missing.");
        }
        return username;
    }

    @GetMapping
    public ResponseEntity<List<RepositoryDto>> getMyRepositories(
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String username = getCurrentUsername(oauthUser);
        List<RepositoryDto> repos = repositoryService.getAllByUser(username);
        return ResponseEntity.ok(repos);
    }


    @GetMapping("/{repoId}")
    public ResponseEntity<RepositoryDto> getRepositoryById(
            @PathVariable Long repoId,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String username = getCurrentUsername(oauthUser);
        RepositoryDto repo = repositoryService.getById(repoId, username);
        return ResponseEntity.ok(repo);
    }


    @GetMapping("/by-full-name")
    public ResponseEntity<RepositoryDto> getByFullName(
            @RequestParam String fullName,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);
        return ResponseEntity.ok(
                repositoryService.getByFullName(fullName, username)
        );
    }


    @PutMapping("/{repoId}/config")
    public ResponseEntity<RepositoryDto> updateRepositoryConfig(
            @PathVariable Long repoId,
            @RequestBody RepositoryConfigDto configDto,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        String username = getCurrentUsername(oauthUser);
        RepositoryDto updated = repositoryService.updateConfig(repoId, username, configDto);
        return ResponseEntity.ok(updated);
    }
}