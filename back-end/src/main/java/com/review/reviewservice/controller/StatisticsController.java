package com.review.reviewservice.controller;

import com.review.reviewservice.dto.*;
import com.review.reviewservice.service.StatisticsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/statistics")
public class StatisticsController {

    private final StatisticsService statisticsService;

    @Autowired
    public StatisticsController(StatisticsService statisticsService) {
        this.statisticsService = statisticsService;
    }

    @GetMapping("/user/{username}")
    public ResponseEntity<UserStatsDto> getUserStats(@PathVariable String username) {
        return ResponseEntity.ok(statisticsService.getStatsForUser(username));
    }
    @GetMapping("/user/{username}/repos")
    public ResponseEntity<List<String>> getDistinctRepos(@PathVariable String username) {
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
            @RequestParam(required = false) String repoFullName
    ) {
        CostStatsRequest req = new CostStatsRequest(
                username, startDate, endDate, model, status, feedbackType, repoFullName
        );
        return ResponseEntity.ok(statisticsService.getCostStats(req));
    }
}