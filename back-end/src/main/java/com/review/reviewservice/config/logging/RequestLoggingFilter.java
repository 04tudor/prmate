package com.review.reviewservice.config.logging;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.RequestLoggingConstants;
import com.review.reviewservice.model.entity.RequestAudit;
import com.review.reviewservice.model.repository.RequestAuditRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.scheduling.annotation.Async;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;
import org.springframework.web.util.ContentCachingResponseWrapper;

import java.io.IOException;
import java.time.LocalDateTime;

@Component
@Slf4j
@AllArgsConstructor
public class RequestLoggingFilter extends OncePerRequestFilter {

    private final RequestAuditRepository repository;
    private final ObjectMapper objectMapper;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return RequestLoggingConstants.EXCLUDED_PATH_PREFIXES.stream().anyMatch(path::startsWith);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        long start = System.currentTimeMillis();

        ContentCachingRequestWrapper reqWrapper = new ContentCachingRequestWrapper(request);
        ContentCachingResponseWrapper respWrapper = new ContentCachingResponseWrapper(response);

        filterChain.doFilter(reqWrapper, respWrapper);

        long duration = System.currentTimeMillis() - start;

        String username = extractUsername();

        String requestBodyStr = getRequestBody(reqWrapper);
        String responseBodyStr = getResponseBody(respWrapper);

        JsonNode requestBodyJson = null;
        JsonNode responseBodyJson = null;

        if (requestBodyStr != null && !requestBodyStr.isEmpty()) {
            String requestContentType = reqWrapper.getContentType();
            boolean isJsonRequest = requestContentType != null &&
                    (requestContentType.contains("application/json") || requestContentType.contains("application/problem+json"));

            try {
                if (requestBodyStr.length() > 50000) {
                    log.warn("Request body too large ({} chars), storing truncated raw text",
                            requestBodyStr.length());
                    requestBodyJson = objectMapper.createObjectNode()
                            .put("raw", truncate(requestBodyStr, 4000))
                            .put("original_size", requestBodyStr.length());
                } else if (isJsonRequest) {
                    requestBodyJson = objectMapper.readTree(requestBodyStr);
                } else {
                    requestBodyJson = objectMapper.createObjectNode()
                            .put("raw", truncate(requestBodyStr, 4000))
                            .put("content_type", requestContentType != null ? requestContentType : "unknown");
                }
            } catch (Exception e) {
                log.warn("Failed to parse JSON request body (Content-Type: {}), saving as raw text fallback",
                        requestContentType, e);
                requestBodyJson = objectMapper.createObjectNode()
                        .put("raw", truncate(requestBodyStr, 4000));
            }
        }

        if (responseBodyStr != null && !responseBodyStr.isEmpty()) {
            String contentType = respWrapper.getContentType();
            boolean isJsonContent = contentType != null &&
                    (contentType.contains("application/json") || contentType.contains("application/problem+json"));

            try {
                if (responseBodyStr.length() > RequestLoggingConstants.MAX_BODY_SIZE) {
                    responseBodyJson = objectMapper.createObjectNode()
                            .put("raw", truncate(responseBodyStr, RequestLoggingConstants.TRUNCATE_SIZE))
                            .put("original_size", responseBodyStr.length());
                } else if (isJsonContent) {
                    responseBodyJson = objectMapper.readTree(responseBodyStr);
                } else {
                    responseBodyJson = objectMapper.createObjectNode()
                            .put("raw", truncate(responseBodyStr, 4000))
                            .put("content_type", contentType != null ? contentType : "unknown");
                }
            } catch (Exception e) {
                log.warn("Failed to parse JSON response body (Content-Type: {}), saving as raw text fallback",
                        contentType, e);
                responseBodyJson = objectMapper.createObjectNode()
                        .put("raw", truncate(responseBodyStr, 4000));
            }
        }

        RequestAudit audit = RequestAudit.builder()
                .method(request.getMethod())
                .path(request.getRequestURI())
                .queryString(request.getQueryString())
                .remoteAddr(getClientIp(request))
                .username(username)
                .status(respWrapper.getStatus())
                .durationMs(duration)
                .requestBody(requestBodyJson)
                .responseBody(responseBodyJson)
                .createdAt(LocalDateTime.now())
                .build();

        saveAuditAsync(audit);

        respWrapper.copyBodyToResponse();
    }

    private String extractUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }

        Object principal = auth.getPrincipal();

        if (principal instanceof OAuth2User oAuth2User) {
            return oAuth2User.getName();
        }

        if (principal instanceof UserDetails userDetails) {
            return userDetails.getUsername();
        }

        return null;
    }

    private String getClientIp(HttpServletRequest request) {
        String ip = request.getHeader("X-Forwarded-For");
        return (ip != null && !ip.isEmpty()) ? ip : request.getRemoteAddr();
    }

    private String getRequestBody(ContentCachingRequestWrapper wrapper) {
        byte[] content = wrapper.getContentAsByteArray();
        if (content.length == 0) {
            return null;
        }

        String charset = wrapper.getCharacterEncoding();
        if (charset == null || charset.isBlank()) {
            charset = "UTF-8";
        }

        try {
            return new String(content, charset);
        } catch (Exception e) {
            log.warn("Cannot decode request body", e);
            return "[request body unreadable - encoding issue]";
        }
    }

    private String getResponseBody(ContentCachingResponseWrapper wrapper) {
        byte[] content = wrapper.getContentAsByteArray();
        if (content.length == 0) {
            return null;
        }

        String charset = wrapper.getCharacterEncoding();
        if (charset == null || charset.isBlank()) {
            charset = "UTF-8";
        }

        try {
            return new String(content, charset);
        } catch (Exception e) {
            log.warn("Cannot decode response body", e);
            return "[response body unreadable - encoding issue]";
        }
    }

    private String truncate(String s, int maxLength) {
        if (s == null) {
            return null;
        }
        if (s.length() <= maxLength) {
            return s;
        }
        return s.substring(0, maxLength) + " … [truncated " + (s.length() - maxLength) + " chars]";
    }

    @Async("auditExecutor")
    public void saveAuditAsync(RequestAudit audit) {
        try {
            repository.save(audit);
        } catch (Exception e) {
            log.error("Failed to save audit log asynchronously", e);
        }
    }
}