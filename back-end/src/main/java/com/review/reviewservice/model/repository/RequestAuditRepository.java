package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.RequestAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.LocalDateTime;

public interface RequestAuditRepository extends JpaRepository<RequestAudit, Long> , JpaSpecificationExecutor<RequestAudit> {

    long deleteByCreatedAtBefore(LocalDateTime delBefore);

    long countByCreatedAtAfter(LocalDateTime since);

}
