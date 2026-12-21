package com.review.reviewservice.service;

import com.review.reviewservice.model.entity.RequestAudit;
import com.review.reviewservice.model.repository.RequestAuditRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@Slf4j
@RequiredArgsConstructor
public class AsyncAuditService {

    private final RequestAuditRepository repository;

    @Async("auditExecutor")
    public void saveAuditAsync(RequestAudit audit) {
        try {
            repository.save(audit);
        } catch (Exception e) {
            log.error("Failed to save audit log asynchronously", e);
        }
    }
}
