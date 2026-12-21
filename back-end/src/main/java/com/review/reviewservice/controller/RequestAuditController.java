package com.review.reviewservice.controller;

import com.review.reviewservice.dto.RequestAuditDTO;
import com.review.reviewservice.dto.RequestAuditDetailDTO;
import com.review.reviewservice.service.RequestAuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.constraints.Min;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/admin/audit")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class RequestAuditController {

    private final RequestAuditService auditService;

    @GetMapping
    public Page<RequestAuditDTO> getAll(
            @PageableDefault(size = 50, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return auditService.findAll(pageable);
    }

    @GetMapping("/{id}")
    public ResponseEntity<RequestAuditDetailDTO> getById(@PathVariable Long id) {
        return auditService.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/filter")
    public Page<RequestAuditDTO> filter(
            @RequestParam(required = false) String username,
            @RequestParam(required = false) Integer status,
            @RequestParam(required = false) String method,
            @RequestParam(required = false) String path,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @PageableDefault(size = 50, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        return auditService.search(username, status, method, path, from, to, pageable);
    }

    @DeleteMapping("/cleanup")
    public ResponseEntity<String> manualCleanup(
            @RequestParam(defaultValue = "30") @Min(1) int days) {

        LocalDateTime threshold = LocalDateTime.now().minusDays(days);
        long deleted = auditService.deleteOlderThan(threshold);

        return ResponseEntity.ok("Deleted " + deleted + " data older than " + days + " days.");
    }

    @GetMapping("/stats")
    public ResponseEntity<StatsDTO> getStats() {
        long total = auditService.countAll();
        long last7Days = auditService.countLastDays(7);
        long last24Hours = auditService.countLastHours(24);

        return ResponseEntity.ok(new StatsDTO(total, last7Days, last24Hours));
    }

    public record StatsDTO(long total, long last7Days, long last24Hours) {}
}