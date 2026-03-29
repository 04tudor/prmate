package com.review.reviewservice.service.ai.strategy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.web.client.RestTemplate;
import java.util.List;

@RequiredArgsConstructor
public class ChatGptStrategy implements AiProviderStrategy {
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final String apiUrl;
    private final String apiKey;

    @Override
    public String callChat(String username, String model, String systemPrompt, List<MessageDto> history) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(apiKey);
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(objectMapper.createObjectNode().put("role", "system").put("content", systemPrompt));
        for (MessageDto msg : history) {
            if (msg.content() != null && msg.role() != null) {
                messages.add(objectMapper.createObjectNode().put("role", msg.role()).put("content", msg.content()));
            }
        }
        body.set("messages", messages);
        body.put("model", model);
        body.put("max_tokens", 4096);
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(apiUrl, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from ChatGPT");
            }
            return bodyStr;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling ChatGPT", e);
        }
    }

    @Override
    public String callReview(String username, String model, String systemPrompt, List<String> fileContents) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(apiKey);
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(objectMapper.createObjectNode().put("role", "system").put("content", systemPrompt));
        for (String fileMsg : fileContents) {
            messages.add(objectMapper.createObjectNode().put("role", "user").put("content", fileMsg));
        }
        body.set("messages", messages);
        body.put("model", model);
        body.put("max_tokens", 4096);
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(apiUrl, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from ChatGPT");
            }
            return bodyStr;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling ChatGPT", e);
        }
    }

    @Override
    public String extractContentFromResponse(String rawJson) {
        try {
            JsonNode root = objectMapper.readTree(rawJson);
            JsonNode choices = root.path("choices");
            if (choices.isArray() && !choices.isEmpty()) {
                return choices.get(0).path("message").path("content").asText("");
            }
            return root.path("choices").get(0).path("text").asText("");
        } catch (Exception e) {
            return "Error extracting response content from ChatGPT";
        }
    }
}
