package com.review.reviewservice.service.ai.strategy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import org.springframework.http.*;
import org.springframework.web.client.RestTemplate;
import java.util.List;

public class AnthropicStrategy implements AiProviderStrategy {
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
        body.put("max_tokens", 4096);
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(objectMapper.createObjectNode().put("role", "user").put("content", systemPrompt));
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
        body.put("max_tokens", 4096);
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(objectMapper.createObjectNode().put("role", "user").put("content", systemPrompt));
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
            JsonNode content = root.path("content");
            if (content.isArray() && !content.isEmpty()) {
                JsonNode first = content.get(0);
                if (first.has("text")) {
                    return first.path("text").asText("");
                }
            }
            return content.asText("");
        } catch (Exception e) {
            return "Error extracting response content from Anthropic";
        }
    }
}

