package com.review.reviewservice.service;

import com.nimbusds.oauth2.sdk.util.StringUtils;
import com.review.reviewservice.dto.RequestAuditDTO;
import com.review.reviewservice.mapper.RequestAuditMapper;
import com.review.reviewservice.model.repository.RequestAuditRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;


@Service
@Slf4j
@RequiredArgsConstructor
public class RequestAuditService {

    private final RequestAuditRepository repository;
    private final RequestAuditMapper mapper;

    @Transactional(readOnly = true)
    public Page<RequestAuditDTO> findAll(Pageable pageable) {
        return repository.findAll(pageable).map(mapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<RequestAuditDTO> search(String username, Integer status, String method,
                                        LocalDateTime from, LocalDateTime to, Pageable pageable) {

        return repository.findAll((root, query, cb) -> {
            var predicates = new ArrayList<Predicate>();

            if (StringUtils.isNotBlank(username)) {
                predicates.add(cb.like(cb.lower(root.get("username")), "%" + username.toLowerCase() + "%"));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (StringUtils.isNotBlank(method)) {
                predicates.add(cb.equal(root.get("method"), method.toUpperCase()));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
            }

            if (predicates.isEmpty()) {
                log.warn("No filters applied - returning all records");
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        }, pageable).map(mapper::toDto);
    }

    public long countAll() {
        return repository.count();
    }

    public long countLastDays(int days) {
        return repository.countByCreatedAtAfter(LocalDateTime.now().minusDays(days));
    }

    public long countLastHours(int hours) {
        return repository.countByCreatedAtAfter(LocalDateTime.now().minusHours(hours));
    }
    @Transactional
    public long deleteOlderThan(LocalDateTime delBefore) {
        return repository.deleteByCreatedAtBefore(delBefore);
    }
}