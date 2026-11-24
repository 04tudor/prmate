package com.review.reviewservice.service.ai.strategy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import lombok.RequiredArgsConstructor;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.http.*;
import org.springframework.web.client.RestTemplate;
import java.util.List;
import java.util.Locale;

@RequiredArgsConstructor
public class ChatGptStrategy implements AiProviderStrategy {
    private static final int DEFAULT_MAX_TOKENS = 4096;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final String apiUrl;
    private final String apiKey;

    @Override
    public String callChat(String username, String model, String systemPrompt, List<MessageDto> history) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(apiKey);
        boolean useResponsesApi = usesResponsesApi(model);
        ObjectNode body = useResponsesApi
                ? buildResponsesChatBody(model, systemPrompt, history)
                : buildChatCompletionsChatBody(model, systemPrompt, history);
        String targetUrl = useResponsesApi ? resolveResponsesApiUrl() : apiUrl;
        try {
            String requestBody = body.toString();
            HttpEntity<String> request = new HttpEntity<>(requestBody, headers);
            ResponseEntity<String> response = restTemplate.exchange(targetUrl, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from ChatGPT");
            }
            return bodyStr;
        } catch (RestClientResponseException e) {
            throw new CodeReviewServiceException(buildApiErrorMessage("chat", model, requestBodySize(body), e), e);
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling ChatGPT", e);
        }
    }

    @Override
    public String callReview(String username, String model, String systemPrompt, List<String> fileContents) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(apiKey);
        boolean useResponsesApi = usesResponsesApi(model);
        ObjectNode body = useResponsesApi
                ? buildResponsesReviewBody(model, systemPrompt, fileContents)
                : buildChatCompletionsReviewBody(model, systemPrompt, fileContents);
        String targetUrl = useResponsesApi ? resolveResponsesApiUrl() : apiUrl;
        try {
            String requestBody = body.toString();
            HttpEntity<String> request = new HttpEntity<>(requestBody, headers);
            ResponseEntity<String> response = restTemplate.exchange(targetUrl, HttpMethod.POST, request, String.class);
            String bodyStr = response.getBody();
            if (bodyStr == null || bodyStr.isBlank()) {
                throw new CodeReviewServiceException("Empty response from ChatGPT");
            }
            return bodyStr;
        } catch (RestClientResponseException e) {
            throw new CodeReviewServiceException(buildApiErrorMessage("review", model, requestBodySize(body), e), e);
        } catch (Exception e) {
            throw new CodeReviewServiceException("Error calling ChatGPT", e);
        }
    }

    @Override
    public String extractContentFromResponse(String rawJson) {
        try {
            JsonNode root = objectMapper.readTree(rawJson);
            if (isResponsesApiResponse(root)) {
                return extractResponsesApiText(root);
            }
            JsonNode choices = root.path("choices");
            if (choices.isArray() && !choices.isEmpty()) {
                return choices.get(0).path("message").path("content").asText("");
            }
            return "";
        } catch (Exception e) {
            return "";
        }
    }

    private ArrayNode buildMessages(String systemPrompt, List<MessageDto> history) {
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(objectMapper.createObjectNode().put("role", "system").put("content", systemPrompt));
        for (MessageDto msg : history) {
            if (msg.content() != null && msg.role() != null) {
                messages.add(objectMapper.createObjectNode().put("role", msg.role()).put("content", msg.content()));
            }
        }
        return messages;
    }

    private ObjectNode buildChatCompletionsChatBody(String model, String systemPrompt, List<MessageDto> history) {
        ObjectNode body = objectMapper.createObjectNode();
        body.set("messages", buildMessages(systemPrompt, history));
        body.put("model", model);
        addTokenLimit(body, model);
        return body;
    }

    private ObjectNode buildResponsesChatBody(String model, String systemPrompt, List<MessageDto> history) {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", model);
        body.put("instructions", systemPrompt);
        body.put("max_output_tokens", DEFAULT_MAX_TOKENS);
        body.set("input", buildResponsesChatInput(history));
        return body;
    }

    private ArrayNode buildResponsesChatInput(List<MessageDto> history) {
        ArrayNode input = objectMapper.createArrayNode();
        for (MessageDto msg : history) {
            if (msg == null || msg.role() == null || msg.content() == null || msg.content().isBlank()) {
                continue;
            }
            input.add(objectMapper.createObjectNode().put("role", msg.role()).put("content", msg.content()));
        }
        return input;
    }

    private void addTokenLimit(ObjectNode body, String model) {
        if (usesMaxCompletionTokens(model)) {
            body.put("max_completion_tokens", DEFAULT_MAX_TOKENS);
            return;
        }
        body.put("max_tokens", DEFAULT_MAX_TOKENS);
    }

    private ObjectNode buildChatCompletionsReviewBody(String model, String systemPrompt, List<String> fileContents) {
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(objectMapper.createObjectNode().put("role", "system").put("content", systemPrompt));
        for (String fileMsg : fileContents) {
            messages.add(objectMapper.createObjectNode().put("role", "user").put("content", fileMsg));
        }
        body.set("messages", messages);
        body.put("model", model);
        addTokenLimit(body, model);
        return body;
    }

    private ObjectNode buildResponsesReviewBody(String model, String systemPrompt, List<String> fileContents) {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", model);
        body.put("instructions", systemPrompt);
        body.put("max_output_tokens", DEFAULT_MAX_TOKENS);

        StringBuilder input = new StringBuilder();
        for (int i = 0; i < fileContents.size(); i++) {
            input.append("File payload ").append(i + 1).append("\n");
            input.append(fileContents.get(i)).append("\n\n");
        }
        body.put("input", input.toString().trim());
        return body;
    }

    private boolean usesMaxCompletionTokens(String model) {
        if (model == null) {
            return false;
        }
        String normalizedModel = model.toLowerCase(Locale.ROOT);
        return normalizedModel.startsWith("gpt-5")
                || normalizedModel.startsWith("gpt-6")
                || normalizedModel.startsWith("o1")
                || normalizedModel.startsWith("o3")
                || normalizedModel.startsWith("o4");
    }

    private boolean usesResponsesApi(String model) {
        if (model == null) {
            return false;
        }
        String normalizedModel = model.toLowerCase(Locale.ROOT);
        return normalizedModel.startsWith("gpt-5")
                || normalizedModel.startsWith("gpt-6")
                || normalizedModel.startsWith("o1")
                || normalizedModel.startsWith("o3")
                || normalizedModel.startsWith("o4");
    }

    private String resolveResponsesApiUrl() {
        if (apiUrl == null || apiUrl.isBlank()) {
            return "https://api.openai.com/v1/responses";
        }
        if (apiUrl.endsWith("/responses") || apiUrl.endsWith("/responses/")) {
            return apiUrl;
        }
        if (apiUrl.contains("/chat/completions")) {
            return apiUrl.replace("/chat/completions", "/responses");
        }
        if (apiUrl.endsWith("/")) {
            return apiUrl + "responses";
        }
        return apiUrl + "/responses";
    }

    private int requestBodySize(ObjectNode body) {
        return body == null ? 0 : body.toString().length();
    }

    private boolean isResponsesApiResponse(JsonNode root) {
        return "response".equalsIgnoreCase(root.path("object").asText()) || root.has("output");
    }

    private String extractResponsesApiText(JsonNode root) {
        JsonNode output = root.path("output");
        if (!output.isArray()) {
            return "";
        }

        StringBuilder text = new StringBuilder();
        for (JsonNode item : output) {
            if (!"message".equalsIgnoreCase(item.path("type").asText())) {
                continue;
            }
            JsonNode content = item.path("content");
            if (!content.isArray()) {
                continue;
            }
            for (JsonNode part : content) {
                if ("output_text".equalsIgnoreCase(part.path("type").asText())) {
                    String partText = part.path("text").asText("");
                    if (!partText.isBlank()) {
                        if (!text.isEmpty()) {
                            text.append("\n");
                        }
                        text.append(partText);
                    }
                }
            }
        }
        return text.toString();
    }

    private String buildApiErrorMessage(String operation, String model, int requestBodyChars, RestClientResponseException exception) {
        String responseBody = exception.getResponseBodyAsString();
        String responseSnippet = responseBody == null || responseBody.isBlank()
                ? "[no body]"
                : responseBody.substring(0, Math.min(responseBody.length(), 500));

        return "ChatGPT " + operation + " failed with " + exception.getStatusCode().value()
                + " for model " + model
                + " (requestBodyChars=" + requestBodyChars + "): "
                + responseSnippet;
    }
}
