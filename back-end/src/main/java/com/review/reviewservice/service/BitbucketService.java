package com.review.reviewservice.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.config.BitbucketProperties;
import com.review.reviewservice.dto.*;
import com.review.reviewservice.exceptions.OAuth2TokenNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.*;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
public class BitbucketService {

    private final RestTemplate restTemplate;
    private final BitbucketProperties properties;
    private final ObjectMapper objectMapper;
    @Autowired
    private OAuth2AuthorizedClientService authorizedClientService;

    @Autowired
    public BitbucketService(RestTemplate restTemplate, BitbucketProperties properties) {
        this.restTemplate = restTemplate;
        this.properties = properties;
        this.objectMapper = new ObjectMapper();
    }

    private String getAccessToken(String principalName) {
        OAuth2AuthorizedClient client = authorizedClientService.loadAuthorizedClient("bitbucket-login", principalName);
        if (client == null || client.getAccessToken() == null) {
            throw new OAuth2TokenNotFoundException("OAuth2 token not found for user: " + principalName);
        }
        return client.getAccessToken().getTokenValue();
    }


    private HttpHeaders createAuthHeaders(String accessToken) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return headers;
    }
    public List<FileData> getModifiedFiles(BitbucketWebhookPayload payload, String principalName) {
        List<FileData> files = new ArrayList<>();
        try {
            String accessToken = getAccessToken(principalName);
            HttpHeaders headers = createAuthHeaders(accessToken);

            String diffstatHref = payload.getPullRequest().getLinks().getDiffstat().getHref();
            URI diffstatUrl = new URI(diffstatHref);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            ResponseEntity<DiffstatResponse> response = restTemplate.exchange(
                    diffstatUrl, HttpMethod.GET, request, DiffstatResponse.class
            );

            if (response.getBody() != null && response.getBody().getValues() != null) {
                for (DiffstatEntry entry : response.getBody().getValues()) {
                    FileInfo file = entry.getNewFile();
                    if (file != null && file.getPath() != null) {
                        String fileContentUrl = file.getLinks().getSelf().getHref();
                        ResponseEntity<String> contentResponse = restTemplate.exchange(
                                URI.create(fileContentUrl), HttpMethod.GET, request, String.class
                        );

                        files.add(new FileData(file.getPath(), contentResponse.getBody()));
                    }
                }
            }
        } catch (Exception e) {
            log.error("Error on extracting modified files from PR: {}", e.getMessage(), e);
        }

        return files;
    }

    public void postCommentToPullRequest(BitbucketWebhookPayload payload, String comment,String principalName) {
        try {
            String accessToken = getAccessToken(principalName);
            HttpHeaders headers = createAuthHeaders(accessToken);
            String commentUrl = String.format("https://api.bitbucket.org/2.0/repositories/%s/pullrequests/%s/comments",
                    payload.getRepository().getFullName(), payload.getPullRequest().getId());

            ObjectNode commentPayload = objectMapper.createObjectNode();
            ObjectNode contentNode = objectMapper.createObjectNode();
            contentNode.put("raw", comment);
            commentPayload.set("content", contentNode);

            String commentPayloadString = objectMapper.writeValueAsString(commentPayload);
            log.info("Bitbucket comment payload: {}", commentPayloadString);

            HttpEntity<String> entity = new HttpEntity<>(commentPayloadString, headers);

            restTemplate.exchange(commentUrl, HttpMethod.POST, entity, String.class);
        } catch (Exception e) {
            log.error("Error posting comment to PR: {}", e.getMessage(), e);
        }
    }

    public void postInlineCommentToPullRequest(BitbucketWebhookPayload payload, InlineComment inlineComment,String principalName) {
        try {
            String accessToken = getAccessToken(principalName);
            HttpHeaders headers = createAuthHeaders(accessToken);

            String commentUrl = String.format("https://api.bitbucket.org/2.0/repositories/%s/pullrequests/%s/comments",
                    payload.getRepository().getFullName(), payload.getPullRequest().getId());

            ObjectNode commentPayload = objectMapper.createObjectNode();
            ObjectNode contentNode = objectMapper.createObjectNode();
            contentNode.put("raw", inlineComment.getComment());
            commentPayload.set("content", contentNode);

            ObjectNode inlineNode = objectMapper.createObjectNode();
            inlineNode.put("path", inlineComment.getPath());
            inlineNode.put("to", inlineComment.getLineNumber());
            commentPayload.set("inline", inlineNode);

            String commentPayloadString = objectMapper.writeValueAsString(commentPayload);
            log.info("Bitbucket inline comment payload: {}", commentPayloadString);

            HttpEntity<String> entity = new HttpEntity<>(commentPayloadString, headers);
            restTemplate.exchange(commentUrl, HttpMethod.POST, entity, String.class);
        } catch (Exception e) {
            log.error("Error posting inline comment to PR at {}:{}: {}",
                    inlineComment.getPath(), inlineComment.getLineNumber(), e.getMessage(), e);
        }
    }
}