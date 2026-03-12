package com.review.reviewservice.controller;

import com.review.reviewservice.dto.*;
import com.review.reviewservice.service.StatisticsService;
import com.review.reviewservice.util.AuthenticationHelper;
import com.review.reviewservice.util.AuthorizationHelper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@Slf4j
@RestController
@RequestMapping("/statistics")
public class StatisticsController {

    private final StatisticsService statisticsService;
    private final AuthenticationHelper authHelper;
    private final AuthorizationHelper authorizationHelper;

    @Autowired
    public StatisticsController(StatisticsService statisticsService, AuthenticationHelper authHelper, AuthorizationHelper authorizationHelper) {
        this.statisticsService = statisticsService;
        this.authHelper = authHelper;
        this.authorizationHelper = authorizationHelper;
    }

    @GetMapping("/user/{username}")
    public ResponseEntity<UserStatsDto> getUserStats(
            @PathVariable String username,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String currentUsername = authHelper.getCurrentUsername(oauthUser);
        authorizationHelper.requireSameUser(currentUsername, username);

        return ResponseEntity.ok(statisticsService.getStatsForUser(username));
    }

    @GetMapping("/user/{username}/repos")
    public ResponseEntity<List<String>> getDistinctRepos(
            @PathVariable String username,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String currentUsername = authHelper.getCurrentUsername(oauthUser);
        authorizationHelper.requireSameUser(currentUsername, username);

        return ResponseEntity.ok(statisticsService.getDistinctRepos(username));
    }

    @GetMapping("/cost")
    public ResponseEntity<CostStatsDto> getCostStats(
            @RequestParam String username,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String model,
            @RequestParam(required = false) FeedbackStatus status,
            @RequestParam(required = false) FeedbackType feedbackType,
            @RequestParam(required = false) String repoFullName,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String currentUsername = authHelper.getCurrentUsername(oauthUser);
        authorizationHelper.requireSameUser(currentUsername, username);

        CostStatsRequest req = new CostStatsRequest(
                username, startDate, endDate, model, status, feedbackType, repoFullName
        );
        return ResponseEntity.ok(statisticsService.getCostStats(req));
    }
}