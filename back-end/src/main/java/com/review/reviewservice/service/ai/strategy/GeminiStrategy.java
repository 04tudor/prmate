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

public class GeminiStrategy implements AiProviderStrategy {
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final String apiUrl;
    private final String apiKey;

    public GeminiStrategy(RestTemplate restTemplate, ObjectMapper objectMapper, String apiUrl, String apiKey) {
        this.restTemplate = restTemplate;
        this.objectMapper = objectMapper;
        this.apiUrl = apiUrl;
        this.apiKey = apiKey;
    }

    @Override
    public String callChat(String username, String model, String systemPrompt, List<MessageDto> history) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        // Gemini uses API key in URL, not in headers
        String url = apiUrl.endsWith("/") ? apiUrl : apiUrl + "/";
        url += model + ":generateContent?key=" + apiKey;
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode contents = objectMapper.createArrayNode();
        contents.add(createGeminiUserMessage(systemPrompt));
        addGeminiHistory(contents, history);
        body.set("contents", contents);
        body.set("generationConfig", objectMapper.createObjectNode().put("temperature", 0.9).put("maxOutputTokens", 2048));
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(url, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from Gemini");
            }
            return bodyStr;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling Gemini", e);
        }
    }

    @Override
    public String callReview(String username, String model, String systemPrompt, List<String> fileContents) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String url = apiUrl.endsWith("/") ? apiUrl : apiUrl + "/";
        url += model + ":generateContent?key=" + apiKey;
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode contents = objectMapper.createArrayNode();
        contents.add(createGeminiUserMessage(systemPrompt));
        for (String fileMsg : fileContents) {
            contents.add(createGeminiUserMessage(fileMsg));
        }
        body.set("contents", contents);
        body.set("generationConfig", objectMapper.createObjectNode().put("temperature", 0.7).put("maxOutputTokens", 4096));
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(url, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from Gemini");
            }
            return bodyStr;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling Gemini", e);
        }
    }

    @Override
    public String extractContentFromResponse(String rawJson) {
        try {
            JsonNode root = objectMapper.readTree(rawJson);
            JsonNode candidates = root.path("candidates");
            if (candidates.isArray() && !candidates.isEmpty()) {
                JsonNode candidate = candidates.get(0);
                return candidate.path("content").path("parts").get(0).path("text").asText("");
            }
            return "";
        } catch (Exception e) {
            return "Error extracting response content from Gemini";
        }
    }

    private ObjectNode createGeminiUserMessage(String text) {
        return objectMapper.createObjectNode().put("role", "user").set("parts", objectMapper.createArrayNode().add(objectMapper.createObjectNode().put("text", text)));
    }

    private void addGeminiHistory(ArrayNode contents, List<MessageDto> history) {
        String lastRole = "user";
        for (MessageDto msg : history) {
            if (msg.content() == null || msg.role() == null) continue;
            String geminiRole = msg.role().equalsIgnoreCase("assistant") ? "model" : "user";
            if (geminiRole.equals(lastRole)) continue;
            contents.add(objectMapper.createObjectNode().put("role", geminiRole).set("parts", objectMapper.createArrayNode().add(objectMapper.createObjectNode().put("text", msg.content()))));
            lastRole = geminiRole;
        }
    }
}

