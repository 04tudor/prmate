package com.review.reviewservice.service.review;


import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.config.AiProperties;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class AiClient {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final AiProperties properties;

    public String callChat(String aiName, String model, String systemPrompt, List<MessageDto> history) {
        AiProperties.Provider provider = selectProvider(aiName);
        String url = buildUrl(aiName, provider);
        HttpHeaders headers = buildHeaders(aiName, provider);
        ObjectNode body = buildChatBody(aiName, model, systemPrompt, history);

        return execute(url, headers, body, aiName);
    }

    public String callReview(String aiName, String model, String systemPrompt, List<String> fileContents) {
        AiProperties.Provider provider = selectProvider(aiName);
        String url = buildUrl(aiName, provider);
        HttpHeaders headers = buildHeaders(aiName, provider);
        ObjectNode body = buildReviewBody(aiName, model, systemPrompt, fileContents);

        return execute(url, headers, body, aiName);
    }

    private String execute(String url, HttpHeaders headers, ObjectNode body, String aiName) {
        try {
            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> response = restTemplate.exchange(url, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from " + aiName);
            }
            return bodyStr;
        } catch (RestClientException e) {
            log.error("HTTP error calling {}: {}", aiName, e.getMessage(), e);
            throw new CodeReviewServiceException("HTTP error calling " + aiName, e);
        } catch (Exception e) {
            log.error("Unexpected error calling {}: {}", aiName, e.getMessage(), e);
            throw new CodeReviewServiceException("Unexpected error calling " + aiName, e);
        }
    }


    private AiProperties.Provider selectProvider(String aiName) {
        if (aiName == null) throw new IllegalArgumentException("AI name required");
        return switch (aiName.toLowerCase()) {
            case StringConstants.CHATGPT -> properties.getChatgpt();
            case StringConstants.ANTHROPIC -> properties.getAnthropic();
            case StringConstants.GEMINI -> properties.getGemini();
            default -> throw new CodeReviewServiceException("Unknown AI: " + aiName);
        };
    }

    private String buildUrl(String aiName, AiProperties.Provider provider) {
        String url = provider.getApiUrl();
        if (isGemini(aiName)) {
            return url + "?key=" + provider.getApiKey();
        }
        return url;
    }

    private HttpHeaders buildHeaders(String aiName, AiProperties.Provider provider) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        if (isGemini(aiName)) {
        } else if (isAnthropic(aiName)) {
            headers.set("x-api-key", provider.getApiKey());
            headers.set("anthropic-version", "2023-06-01");
        } else {
            headers.setBearerAuth(provider.getApiKey());
        }
        return headers;
    }

    private ObjectNode buildChatBody(String aiName, String model, String systemPrompt, List<MessageDto> history) {
        ObjectNode body = objectMapper.createObjectNode();

        if (isGemini(aiName)) {
            ArrayNode contents = objectMapper.createArrayNode();
            contents.add(createGeminiUserMessage(systemPrompt));
            addGeminiHistory(contents, history);
            body.set("contents", contents);
            body.set("generationConfig", objectMapper.createObjectNode()
                    .put("temperature", 0.9)
                    .put("maxOutputTokens", 2048));
        } else if (isAnthropic(aiName)) {
            body.put("model", model);
            body.put("max_tokens", 2048);
            ArrayNode messages = objectMapper.createArrayNode();
            messages.add(objectMapper.createObjectNode()
                    .put("role", "user")
                    .put("content", systemPrompt));
            addStandardHistory(messages, history);
            body.set("messages", messages);
        } else {
            ArrayNode messages = objectMapper.createArrayNode();
            messages.add(objectMapper.createObjectNode()
                    .put("role", "system")
                    .put("content", systemPrompt));
            addStandardHistory(messages, history);
            body.set("messages", messages);
            body.put("model", model);
            body.put(isReasoningOrNewModel(model) ? "max_completion_tokens" : "max_tokens", 4096);
        }
        return body;
    }

    private ObjectNode buildReviewBody(String aiName, String model, String systemPrompt, List<String> fileContents) {
        ObjectNode body = objectMapper.createObjectNode();

        if (isGemini(aiName)) {
            ArrayNode contents = objectMapper.createArrayNode();
            contents.add(createGeminiUserMessage(systemPrompt));
            for (String fileMsg : fileContents) {
                contents.add(createGeminiUserMessage(fileMsg));
            }
            body.set("contents", contents);
            body.set("generationConfig", objectMapper.createObjectNode()
                    .put("temperature", 0.7)
                    .put("maxOutputTokens", 4096));
        } else if (isAnthropic(aiName)) {
            body.put("model", model);
            body.put("max_tokens", 4096);
            ArrayNode messages = objectMapper.createArrayNode();
            messages.add(objectMapper.createObjectNode()
                    .put("role", "user")
                    .put("content", systemPrompt));
            for (String fileMsg : fileContents) {
                messages.add(objectMapper.createObjectNode()
                        .put("role", "user")
                        .put("content", fileMsg));
            }
            body.set("messages", messages);
        } else {
            ArrayNode messages = objectMapper.createArrayNode();
            messages.add(objectMapper.createObjectNode()
                    .put("role", "system")
                    .put("content", systemPrompt));
            for (String fileMsg : fileContents) {
                messages.add(objectMapper.createObjectNode()
                        .put("role", "user")
                        .put("content", fileMsg));
            }
            body.set("messages", messages);
            body.put("model", model);
            body.put(isReasoningOrNewModel(model) ? "max_completion_tokens" : "max_tokens", 4096);
        }
        return body;
    }

    private ObjectNode createGeminiUserMessage(String text) {
        return objectMapper.createObjectNode()
                .put("role", "user")
                .set("parts", objectMapper.createArrayNode()
                        .add(objectMapper.createObjectNode().put("text", text)));
    }

    private void addGeminiHistory(ArrayNode contents, List<MessageDto> history) {
        for (MessageDto msg : history) {
            if (msg.content() == null || msg.role() == null) continue;
            contents.add(objectMapper.createObjectNode()
                    .put("role", msg.role())
                    .set("parts", objectMapper.createArrayNode()
                            .add(objectMapper.createObjectNode().put("text", msg.content()))));
        }
    }

    private void addStandardHistory(ArrayNode messages, List<MessageDto> history) {
        for (MessageDto msg : history) {
            if (msg.content() == null || msg.role() == null) continue;
            messages.add(objectMapper.createObjectNode()
                    .put("role", msg.role())
                    .put("content", msg.content()));
        }
    }

    private boolean isGemini(String aiName) {
        return StringConstants.GEMINI.equalsIgnoreCase(aiName);
    }

    private boolean isAnthropic(String aiName) {
        return StringConstants.ANTHROPIC.equalsIgnoreCase(aiName);
    }

    private boolean isReasoningOrNewModel(String model) {
        if (model == null) return false;
        String lower = model.toLowerCase();
        return lower.startsWith("o1") || lower.startsWith("o3") || lower.startsWith("o4") ||
                lower.startsWith("gpt-5") || lower.contains("thinking") || lower.contains("pro") ||
                lower.contains("reasoning");
    }
}