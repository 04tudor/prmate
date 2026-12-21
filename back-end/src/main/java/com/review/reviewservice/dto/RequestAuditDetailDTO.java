package com.review.reviewservice.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

@Data
public class RequestAuditDetailDTO {

    private Long id;
    private String createdAt;
    private String username;
    private String method;
    private String path;
    private String queryString;
    private String remoteAddr;
    private Integer status;
    private Long durationMs;
    private JsonNode requestBody;
    private JsonNode responseBody;
}
