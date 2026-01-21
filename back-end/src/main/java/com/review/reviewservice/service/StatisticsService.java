package com.review.reviewservice.service;

import com.review.reviewservice.dto.UserStatsDto;
import com.review.reviewservice.model.repository.FeedbackRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class StatisticsService {
    private final FeedbackRepository feedbackRepository;

    @Autowired
    public StatisticsService(FeedbackRepository feedbackRepository) {
        this.feedbackRepository = feedbackRepository;
    }

    @Transactional(readOnly = true)
    public UserStatsDto getStatsForUser(String username) {
        int total = feedbackRepository.countByReviewedByUsername(username);
        Double avgLenRaw = feedbackRepository.findAvgCommentLengthByReviewedByUsername(username);
        double avgLen = (avgLenRaw != null ? avgLenRaw : 0);
        int repos = feedbackRepository.countDistinctReposByReviewedByUsername(username);
        LocalDateTime lastAt = feedbackRepository.findLastFeedbackAtByReviewedByUsername(username);
        LocalDateTime lastFeedbackAt = (lastAt != null ? lastAt : LocalDateTime.MIN);
        Double avgRateRaw = feedbackRepository.findAvgRateByReviewedByUsername(username);
        double avgRate = (avgRateRaw != null ? avgRateRaw : 0);

        double avgRateRounded = Math.round(avgRate * 100.0) / 100.0;
        double avgLenRounded = Math.round(avgLen * 100.0) / 100.0;

        return new UserStatsDto(total, avgLenRounded, repos, lastFeedbackAt, avgRateRounded);
    }

}
