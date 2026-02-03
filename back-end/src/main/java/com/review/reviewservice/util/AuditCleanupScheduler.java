package com.review.reviewservice.util;

import com.review.reviewservice.service.RequestAuditService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class AuditCleanupScheduler {

    private final RequestAuditService auditService;

    @Scheduled(cron = "0 0 4 * * ?")
    @Transactional
    public void cleanupOldLogs() {
        LocalDateTime threshold = LocalDateTime.now().minusDays(10);
        long deleted = auditService.deleteOlderThan(threshold);
        log.info("Daily clean Up audit: deleted {} data older than 10 days", deleted);
    }
}