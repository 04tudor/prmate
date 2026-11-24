package com.review.reviewservice.service.ai.strategy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.service.ai.GeminiResponseParser;
import org.springframework.http.*;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestTemplate;
import java.util.List;

public class GeminiStrategy implements AiProviderStrategy {
    private static final String GEMINI_3_1_PRO = "gemini-3.1-pro";
    private static final String GEMINI_3_1_PRO_PREVIEW = "gemini-3.1-pro-preview";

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
        String url = buildGenerateContentUrl(model);
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode contents = objectMapper.createArrayNode();
        body.set("systemInstruction", objectMapper.createObjectNode().set("parts",
                objectMapper.createArrayNode().add(objectMapper.createObjectNode().put("text", systemPrompt))));
        addGeminiHistory(contents, history);
        body.set("contents", contents);
        body.set("generationConfig", objectMapper.createObjectNode().put("temperature", temperatureFor(model, 0.9)).put("maxOutputTokens", 2048));
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(url, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from Gemini");
            }
            return bodyStr;
        } catch (RestClientResponseException e) {
            throw createGeminiApiException(e);
        } catch (CodeReviewServiceException e) {
            throw e;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling Gemini", e);
        }
    }

    @Override
    public String callReview(String username, String model, String systemPrompt, List<String> fileContents) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String url = buildGenerateContentUrl(model);
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode contents = objectMapper.createArrayNode();
        body.set("systemInstruction", objectMapper.createObjectNode().set("parts",
                objectMapper.createArrayNode().add(objectMapper.createObjectNode().put("text", systemPrompt))));
        for (String fileMsg : fileContents) {
            contents.add(createGeminiUserMessage(fileMsg));
        }
        body.set("contents", contents);
        body.set("generationConfig", objectMapper.createObjectNode().put("temperature", temperatureFor(model, 0.7)).put("maxOutputTokens", 4096));
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(url, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from Gemini");
            }
            return bodyStr;
        } catch (RestClientResponseException e) {
            throw createGeminiApiException(e);
        } catch (CodeReviewServiceException e) {
            throw e;
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling Gemini", e);
        }
    }

    @Override
    public String extractContentFromResponse(String rawJson) {
        try {
            JsonNode root = objectMapper.readTree(rawJson);
            return GeminiResponseParser.extractText(root);
        } catch (Exception e) {
            return "";
        }
    }

    private ObjectNode createGeminiUserMessage(String text) {
        return objectMapper.createObjectNode().put("role", "user").set("parts", objectMapper.createArrayNode().add(objectMapper.createObjectNode().put("text", text)));
    }

    private String buildGenerateContentUrl(String model) {
        String baseUrl = apiUrl.endsWith("/") ? apiUrl : apiUrl + "/";
        return baseUrl + resolveModel(model) + ":generateContent?key=" + apiKey;
    }

    private String resolveModel(String model) {
        return GEMINI_3_1_PRO.equalsIgnoreCase(model)
                ? GEMINI_3_1_PRO_PREVIEW
                : model;
    }

    private CodeReviewServiceException createGeminiApiException(RestClientResponseException exception) {
        String providerMessage = extractGeminiErrorMessage(exception.getResponseBodyAsString());
        String message = "Gemini API returned " + exception.getStatusCode().value();
        if (!providerMessage.isBlank()) {
            message += ": " + providerMessage;
        }
        return new CodeReviewServiceException(message, exception);
    }

    private String extractGeminiErrorMessage(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) {
            return "";
        }
        try {
            return objectMapper.readTree(responseBody).path("error").path("message").asText("");
        } catch (Exception ignored) {
            return "";
        }
    }

    private double temperatureFor(String model, double legacyTemperature) {
        return model != null && model.startsWith("gemini-3") ? 1.0 : legacyTemperature;
    }

    private void addGeminiHistory(ArrayNode contents, List<MessageDto> history) {
        String lastRole = null;
        for (MessageDto msg : history) {
            if (msg == null || msg.content() == null || msg.role() == null) continue;
            String geminiRole = msg.role().equalsIgnoreCase("assistant") ? "model" : "user";
            if (geminiRole.equals(lastRole)) {
                ((ArrayNode) contents.get(contents.size() - 1).path("parts"))
                        .add(objectMapper.createObjectNode().put("text", msg.content()));
                continue;
            }
            contents.add(objectMapper.createObjectNode().put("role", geminiRole).set("parts", objectMapper.createArrayNode().add(objectMapper.createObjectNode().put("text", msg.content()))));
            lastRole = geminiRole;
        }
    }
}

