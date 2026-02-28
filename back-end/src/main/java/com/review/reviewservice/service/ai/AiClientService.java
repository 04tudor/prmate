package com.review.reviewservice.service.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.config.AiProperties;
import com.review.reviewservice.constants.ReviewConstants;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.model.entity.UserApiKey.AiProvider;
import com.review.reviewservice.service.UserApiKeyService;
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
public class AiClientService {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final AiProperties properties;
    private final UserApiKeyService userApiKeyService;

    public String callChat(String username, String aiName, String model, String systemPrompt, List<MessageDto> history) {
        ProviderConfig config = getProviderConfig(username, aiName);
        String url = buildUrl(aiName, model,config);
        HttpHeaders headers = buildHeaders(aiName, config);
        ObjectNode body = buildChatBody(aiName, model, systemPrompt, history);

        String rawResponse = execute(url, headers, body, aiName);
        return extractContentFromResponse(rawResponse, aiName);
    }

    public String callReview(String username, String aiName, String model, String systemPrompt, List<String> fileContents) {
        ProviderConfig config = getProviderConfig(username, aiName);
        String url = buildUrl(aiName, model,config);
        HttpHeaders headers = buildHeaders(aiName, config);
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

    private ProviderConfig getProviderConfig(String username, String aiName) {
        AiProperties.Provider provider = selectProvider(aiName);
        AiProvider providerEnum = mapToProviderEnum(aiName);
        String userApiKey = userApiKeyService.getApiKeyByUsernameOptional(username, providerEnum)
                .orElseThrow(() -> new CodeReviewServiceException(
                        "No API key configured for " + aiName + ". Please add your API key in settings or use another provider."
                ));

        return new ProviderConfig(provider.getApiUrl(), userApiKey);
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

    private AiProvider mapToProviderEnum(String aiName) {
        return switch (aiName.toLowerCase()) {
            case StringConstants.CHATGPT -> AiProvider.CHATGPT;
            case StringConstants.ANTHROPIC -> AiProvider.ANTHROPIC;
            case StringConstants.GEMINI -> AiProvider.GEMINI;
            default -> throw new CodeReviewServiceException("Unknown AI: " + aiName);
        };
    }

    private String buildUrl(String aiName, String model, ProviderConfig config) {
        String baseUrl = config.apiUrl();

        if (isGemini(aiName)) {
            String normalizedBase = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
            return normalizedBase + model + ":generateContent?key=" + config.apiKey();
        }

        return baseUrl;
    }

    private HttpHeaders buildHeaders(String aiName, ProviderConfig config) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        if (isGemini(aiName)) {
            // Gemini uses API key in URL
        } else if (isAnthropic(aiName)) {
            headers.set("x-api-key", config.apiKey());
            headers.set("anthropic-version", "2023-06-01");
        } else {
            headers.setBearerAuth(config.apiKey());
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
            body.put("max_tokens", 4096);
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
                    .put("maxOutputTokens", ReviewConstants.REVIEW_MAX_TOKENS));
        } else if (isAnthropic(aiName)) {
            body.put("model", model);
            body.put("max_tokens",  ReviewConstants.REVIEW_MAX_TOKENS);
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
            body.put(isReasoningOrNewModel(model) ? "max_completion_tokens" : "max_tokens",  ReviewConstants.REVIEW_MAX_TOKENS);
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
        String lastRole = "user"; // system prompt was already added as "user"
        for (MessageDto msg : history) {
            if (msg.content() == null || msg.role() == null) continue;
            String geminiRole = msg.role().equalsIgnoreCase("assistant") ? "model" : "user";
            if (geminiRole.equals(lastRole)) continue; // skip consecutive same-role messages
            contents.add(objectMapper.createObjectNode()
                    .put("role", geminiRole)
                    .set("parts", objectMapper.createArrayNode()
                            .add(objectMapper.createObjectNode().put("text", msg.content()))));
            lastRole = geminiRole;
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

    private String extractContentFromResponse(String rawJson, String aiName) {
        if (rawJson == null || rawJson.trim().isEmpty()) {
            return "";
        }

        try {
            JsonNode root = objectMapper.readTree(rawJson);

            if (isAnthropic(aiName)) {
                JsonNode content = root.path("content");
                if (content.isArray() && !content.isEmpty()) {
                    JsonNode first = content.get(0);
                    if (first.has("text")) {
                        return first.path("text").asText("");
                    }
                }
                return content.asText("");
            }
            else if (isGemini(aiName)) {
                JsonNode candidates = root.path("candidates");
                if (candidates.isArray() && !candidates.isEmpty()) {
                    JsonNode candidate = candidates.get(0);
                    return candidate.path("content")
                            .path("parts")
                            .get(0)
                            .path("text")
                            .asText("");
                }
                return "";
            }
            else {
                JsonNode choices = root.path("choices");
                if (choices.isArray() && !choices.isEmpty()) {
                    return choices.get(0)
                            .path("message")
                            .path("content")
                            .asText("");
                }
                return root.path("choices").get(0).path("text").asText("");
            }
        } catch (Exception e) {
            log.error("Failed to extract content from {} response: {} | raw: {}",
                    aiName, e.getMessage(), rawJson.length() > 300 ? rawJson.substring(0, 300) + "..." : rawJson);
            return "Error extracting response content from " + aiName;
        }
    }

    private record ProviderConfig(String apiUrl, String apiKey) {}
}