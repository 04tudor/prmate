package com.review.reviewservice.service.ai.strategy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.service.ai.AnthropicResponseParser;
import org.springframework.http.*;
import org.springframework.web.client.RestTemplate;
import java.util.List;

public class AnthropicStrategy implements AiProviderStrategy {
    private static final int CHAT_MAX_TOKENS = 4096;
    private static final int REVIEW_MAX_TOKENS = 16384;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final String apiUrl;
    private final String apiKey;

    public AnthropicStrategy(RestTemplate restTemplate, ObjectMapper objectMapper, String apiUrl, String apiKey) {
        this.restTemplate = restTemplate;
        this.objectMapper = objectMapper;
        this.apiUrl = apiUrl;
        this.apiKey = apiKey;
    }

    @Override
    public String callChat(String username, String model, String systemPrompt, List<MessageDto> history) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-api-key", apiKey);
        headers.set("anthropic-version", "2023-06-01");
        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", model);
        body.put("max_tokens", CHAT_MAX_TOKENS);
        body.put("system", systemPrompt);
        ArrayNode messages = objectMapper.createArrayNode();
        for (MessageDto msg : history) {
            if (msg.content() != null && msg.role() != null) {
                messages.add(objectMapper.createObjectNode().put("role", msg.role()).put("content", msg.content()));
            }
        }
        body.set("messages", messages);
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(apiUrl, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from Anthropic");
            }
            return bodyStr;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling Anthropic", e);
        }
    }

    @Override
    public String callReview(String username, String model, String systemPrompt, List<String> fileContents) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-api-key", apiKey);
        headers.set("anthropic-version", "2023-06-01");
        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", model);
        body.put("max_tokens", REVIEW_MAX_TOKENS);
        body.put("system", systemPrompt);
        ArrayNode messages = objectMapper.createArrayNode();
        for (String fileMsg : fileContents) {
            messages.add(objectMapper.createObjectNode().put("role", "user").put("content", fileMsg));
        }
        body.set("messages", messages);
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(apiUrl, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from Anthropic");
            }
            return bodyStr;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling Anthropic", e);
        }
    }

    @Override
    public String extractContentFromResponse(String rawJson) {
        try {
            JsonNode root = objectMapper.readTree(rawJson);
            String content = AnthropicResponseParser.extractText(root);
            if (content.isBlank()) {
                throw new CodeReviewServiceException("Anthropic response did not contain a text block");
            }
            return content;
        } catch (CodeReviewServiceException e) {
            throw e;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error extracting response content from Anthropic", e);
        }
    }
}

