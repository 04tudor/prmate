package com.review.reviewservice.dto;

import lombok.Data;

@Data
public class RequestAuditDTO {

    private Long id;
    private String createdAt;
    private String username;
    private String method;
    private String path;
    private String queryString;
    private String remoteAddr;
    private String status;
    private String durationMs;
    // (la mărime/sensibilitate):
//  private String requestBodySnippet;
//  private String responseBodySnippet;
}