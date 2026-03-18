package com.review.reviewservice.config.logging;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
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

        ContentCachingRequestWrapper  reqWrapper  = new ContentCachingRequestWrapper(request);
        ContentCachingResponseWrapper respWrapper = new ContentCachingResponseWrapper(response);

        try {
            filterChain.doFilter(reqWrapper, respWrapper);
        } finally {
            try {
                respWrapper.copyBodyToResponse();
            } catch (Exception e) {
                log.warn("Failed to copy response body back to response", e);
            }

            try {
                long duration = System.currentTimeMillis() - start;
                processAudit(request, reqWrapper, respWrapper, duration);
            } catch (Exception e) {
                log.error("Unexpected error building audit log entry — skipping", e);
            }
        }
    }


    private void processAudit(
            HttpServletRequest request,
            ContentCachingRequestWrapper  reqWrapper,
            ContentCachingResponseWrapper respWrapper,
            long duration) {

        String username = extractUsernameQuietly();

        JsonNode requestBodyJson  = buildRequestBodyJson(reqWrapper);
        JsonNode responseBodyJson = buildResponseBodyJson(respWrapper);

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
    }


    private JsonNode buildRequestBodyJson(ContentCachingRequestWrapper wrapper) {
        try {
            String contentType = wrapper.getContentType();

            if (isBinaryContentType(contentType)) {
                return binaryOmittedNode(contentType);
            }

            String body = readBodyAsText(wrapper.getContentAsByteArray(), wrapper.getCharacterEncoding());
            if (body == null || body.isEmpty()) return null;

            body = stripNullBytes(body);

            if (body.length() > 50_000) {
                return objectMapper.createObjectNode()
                        .put("raw", truncate(body, 4_000))
                        .put("original_size", body.length())
                        .put("note", "body too large, truncated");
            }

            boolean isJson = contentType != null &&
                    (contentType.contains("application/json") ||
                            contentType.contains("application/problem+json"));

            if (isJson) {
                try {
                    return objectMapper.readTree(body);
                } catch (Exception e) {
                    log.debug("Request body declared as JSON but failed to parse — saving as raw text");
                    return rawNode(body, contentType);
                }
            }

            return rawNode(body, contentType);

        } catch (Exception e) {
            log.warn("Unexpected error reading request body for audit log", e);
            return errorNode("Failed to read request body: " + e.getMessage());
        }
    }


    private JsonNode buildResponseBodyJson(ContentCachingResponseWrapper wrapper) {
        try {
            String contentType = wrapper.getContentType();

            if (isBinaryContentType(contentType)) {
                return binaryOmittedNode(contentType);
            }

            byte[] content = wrapper.getContentAsByteArray();
            if (content == null || content.length == 0) return null;

            String body = readBodyAsText(content, wrapper.getCharacterEncoding());
            if (body == null || body.isEmpty()) return null;

            body = stripNullBytes(body);

            if (looksLikeBinary(body)) {
                return binaryOmittedNode(contentType);
            }

            if (body.length() > RequestLoggingConstants.MAX_BODY_SIZE) {
                return objectMapper.createObjectNode()
                        .put("raw", truncate(body, RequestLoggingConstants.TRUNCATE_SIZE))
                        .put("original_size", body.length())
                        .put("note", "body too large, truncated");
            }

            boolean isJson = contentType != null &&
                    (contentType.contains("application/json") ||
                            contentType.contains("application/problem+json"));

            if (isJson) {
                try {
                    return objectMapper.readTree(body);
                } catch (Exception e) {
                    log.debug("Response body declared as JSON but failed to parse — saving as raw text");
                    return rawNode(body, contentType);
                }
            }

            return rawNode(body, contentType);

        } catch (Exception e) {
            log.warn("Unexpected error reading response body for audit log", e);
            return errorNode("Failed to read response body: " + e.getMessage());
        }
    }


    private boolean isBinaryContentType(String contentType) {
        if (contentType == null) return false;
        String ct = contentType.toLowerCase();
        return ct.contains("application/pdf")
                || ct.contains("application/octet-stream")
                || ct.contains("application/zip")
                || ct.contains("application/gzip")
                || ct.contains("application/x-tar")
                || ct.contains("application/vnd.ms-")
                || ct.contains("application/vnd.openxmlformats")
                || ct.contains("image/")
                || ct.contains("audio/")
                || ct.contains("video/")
                || ct.contains("font/");
    }


    private boolean looksLikeBinary(String body) {
        if (body == null || body.length() < 20) return false;
        long nonPrintable = body.chars()
                .filter(c -> c < 32 && c != '\n' && c != '\r' && c != '\t')
                .count();
        return nonPrintable > (body.length() * 0.01);
    }


    private String readBodyAsText(byte[] content, String charset) {
        if (content == null || content.length == 0) return null;
        String encoding = (charset != null && !charset.isBlank()) ? charset : "UTF-8";
        try {
            return new String(content, encoding);
        } catch (Exception e) {
            log.warn("Cannot decode body with encoding '{}', trying UTF-8", encoding);
            try {
                return new String(content, "UTF-8");
            } catch (Exception ex) {
                log.warn("Cannot decode body as UTF-8 either", ex);
                return null;
            }
        }
    }

    private String stripNullBytes(String s) {
        if (s == null) return null;
        return s.replace("\u0000", "");
    }

    private String truncate(String s, int maxLength) {
        if (s == null) return null;
        if (s.length() <= maxLength) return s;
        return s.substring(0, maxLength) + " … [truncated " + (s.length() - maxLength) + " chars]";
    }


    private ObjectNode rawNode(String body, String contentType) {
        ObjectNode node = objectMapper.createObjectNode()
                .put("raw", truncate(body, 4_000));
        if (contentType != null) node.put("content_type", contentType);
        return node;
    }

    private ObjectNode binaryOmittedNode(String contentType) {
        ObjectNode node = objectMapper.createObjectNode()
                .put("raw", "[binary content omitted]");
        if (contentType != null) node.put("content_type", contentType);
        return node;
    }

    private ObjectNode errorNode(String message) {
        return objectMapper.createObjectNode().put("error", message);
    }


    private String extractUsernameQuietly() {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth == null || !auth.isAuthenticated()) return null;

            Object principal = auth.getPrincipal();
            if (principal instanceof OAuth2User oAuth2User)  return oAuth2User.getName();
            if (principal instanceof UserDetails userDetails) return userDetails.getUsername();
            return null;
        } catch (Exception e) {
            log.debug("Could not extract username for audit log", e);
            return null;
        }
    }

    private String getClientIp(HttpServletRequest request) {
        try {
            String ip = request.getHeader("X-Forwarded-For");
            if (ip != null && !ip.isBlank()) {
                return ip.split(",")[0].trim();
            }
            return request.getRemoteAddr();
        } catch (Exception e) {
            return "unknown";
        }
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