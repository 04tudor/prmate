package com.review.reviewservice.config.logging;

import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.AppenderBase;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.config.SpringContextProvider;
import com.review.reviewservice.model.entity.RequestAudit;
import com.review.reviewservice.service.AsyncAuditService;

import java.time.LocalDateTime;


public class ErrorAuditAppender extends AppenderBase<ILoggingEvent> {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    @Override
    protected void append(ILoggingEvent eventObject) {
        if (eventObject == null || !"ERROR".equals(eventObject.getLevel().toString())) {
            return;
        }

        String loggerName = eventObject.getLoggerName();
        if (loggerName != null && (
                loggerName.contains(ErrorAuditAppender.class.getSimpleName()) ||
                loggerName.contains("AsyncAuditService")
        )) {
            return;
        }

        AsyncAuditService asyncAuditService = SpringContextProvider.getBean(AsyncAuditService.class);
        if (asyncAuditService == null) {
            return;
        }

        ObjectNode responseBody = OBJECT_MAPPER.createObjectNode()
                .put("type", "server_error")
                .put("logger", safe(loggerName))
                .put("thread", safe(eventObject.getThreadName()))
                .put("message", safe(eventObject.getFormattedMessage()));

        if (eventObject.getThrowableProxy() != null) {
            responseBody.put("exception", safe(eventObject.getThrowableProxy().getClassName()));
            responseBody.put("exception_message", safe(eventObject.getThrowableProxy().getMessage()));
        }

        String username = null;
        if (eventObject.getMDCPropertyMap() != null) {
            username = eventObject.getMDCPropertyMap().get("username");
        }

        RequestAudit audit = RequestAudit.builder()
                .method("ERROR")
                .path(safe(loggerName))
                .queryString(null)
                .remoteAddr("server")
                .username(username)
                .status(500)
                .durationMs(0)
                .requestBody(null)
                .responseBody(responseBody)
                .createdAt(LocalDateTime.now())
                .build();

        asyncAuditService.saveAuditAsync(audit);
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }
}

