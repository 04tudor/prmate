package com.review.reviewservice.service;

import com.review.reviewservice.dto.CostStatsDto;
import com.review.reviewservice.dto.CostStatsRequest;
import com.review.reviewservice.dto.UserStatsDto;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.repository.FeedbackRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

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

    @Transactional(readOnly = true)
    public CostStatsDto getCostStats(CostStatsRequest req) {
        Specification<Feedback> spec = buildCostSpecFilter(req);

        List<Feedback> results = feedbackRepository.findAll(spec);

        BigDecimal totalCost = results.stream()
                .map(f -> f.getCost() != null ? f.getCost() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new CostStatsDto(
                req.username(),
                totalCost,
                (long) results.size(),
                req.startDate(),
                req.endDate(),
                req.model(),
                req.status(),
                req.feedbackType(),
                req.repoFullName()
        );
    }

    private Specification<Feedback> buildCostSpecFilter(CostStatsRequest req) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (req.username() != null) {
                predicates.add(cb.equal(root.get("reviewedByUsername"), req.username()));
            }

            if (req.startDate() != null) {
                predicates.add(cb.greaterThanOrEqualTo(
                        root.get("createdAt"),
                        req.startDate().atStartOfDay()
                ));
            }
            if (req.endDate() != null) {
                predicates.add(cb.lessThanOrEqualTo(
                        root.get("createdAt"),
                        req.endDate().atTime(23, 59, 59, 999_999_999)
                ));
            }

            if (req.model() != null) {
                predicates.add(cb.equal(root.get("model"), req.model()));
            }
            if (req.status() != null) {
                predicates.add(cb.equal(root.get("status"), req.status()));
            }
            if (req.feedbackType() != null) {
                predicates.add(cb.equal(root.get("feedbackType"), req.feedbackType()));
            }
            if (req.repoFullName() != null) {
                predicates.add(cb.equal(root.get("repoFullName"), req.repoFullName()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    @Transactional(readOnly = true)
    public List<String> getDistinctRepos(String username) {
        return feedbackRepository.findDistinctRepoFullNamesByReviewedByUsername(username);
    }
}