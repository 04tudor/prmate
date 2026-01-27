package com.review.reviewservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.review.reviewservice.config.AiProperties;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FileData;
import com.review.reviewservice.dto.InlineComment;
import com.review.reviewservice.dto.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
public class CodeReviewService {
    private final AiProperties properties;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    private static final String CONTENT_KEY = "content";
    private static final String PARTS_KEY = "parts";

    @Autowired
    public CodeReviewService(AiProperties properties, RestTemplate restTemplate, ObjectMapper objectMapper) {
        this.properties = properties;
        this.restTemplate = restTemplate;
        this.objectMapper = objectMapper;
    }

    /**
     * Engages in a friendly chat conversation with the specified AI model, using user context.
     */
    public String chat(String aiName, String model, List<MessageDto> history) {
        if (history == null || history.isEmpty()) {
            log.warn("No chat history provided");
            return "Error: No chat history provided";
        }

        try {
            AiProperties.Provider provider = selectProvider(aiName);

            Authentication auth = SecurityContextHolder.getContext() != null
                    ? SecurityContextHolder.getContext().getAuthentication()
                    : null;

            String username = (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";

            String dynamicPrompt = String.format(
                    "You are a friendly and knowledgeable AI assistant named %s, assisting user '%s'. " +
                            "Provide helpful, concise, and engaging responses. " +
                            "Use a conversational tone and adapt to the user's context based on the chat history.",
                    aiName, username
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            ObjectNode body = objectMapper.createObjectNode();
            String apiUrl = provider.getApiUrl();

            if (isGemini(aiName)) {
                apiUrl = apiUrl + "?key=" + provider.getApiKey();
                buildGeminiRequestBody(body, dynamicPrompt, history);
            } else if (isAnthropic(aiName)) {
                headers.set("x-api-key", provider.getApiKey());
                headers.set("anthropic-version", "2023-06-01");
                buildAnthropicRequestBody(body,model, dynamicPrompt, history);
            } else {
                headers.setBearerAuth(provider.getApiKey());
                buildDefaultRequestBody(body, model, dynamicPrompt, history);
            }

            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> responseEntity =
                    restTemplate.exchange(apiUrl, HttpMethod.POST, request, String.class);

            String responseBody = responseEntity.getBody();
            if (responseBody == null || responseBody.isBlank()) {
                return "Error: Empty response body from " + aiName;
            }

            return extractContent(responseBody, aiName);

        } catch (CodeReviewServiceException e) {
            log.error("Error during {} chat: {}", aiName, e.getMessage(), e);
            return "Error during " + aiName + " chat: " + e.getMessage();
        } catch (RestClientException e) {
            log.error("HTTP error during {} chat: {}", aiName, e.getMessage(), e);
            return "Error during " + aiName + " chat (HTTP): " + e.getMessage();
        } catch (Exception e) {
            log.error("Unexpected error during {} chat: {}", aiName, e.getMessage(), e);
            return "Error during " + aiName + " chat: " + e.getMessage();
        }
    }

    private void buildGeminiRequestBody(ObjectNode body, String dynamicPrompt, List<MessageDto> history) {
        ArrayNode contents = objectMapper.createArrayNode();
        addSystemMessageForGemini(contents, dynamicPrompt);
        addHistoryMessagesForGemini(contents, history);
        body.set("contents", contents);
        body.set("generationConfig", objectMapper.createObjectNode()
                .put("temperature", 0.9)
                .put("maxOutputTokens", 2048));
    }

    private void buildAnthropicRequestBody(ObjectNode body, String model, String dynamicPrompt, List<MessageDto> history) {
        body.put("model", model);
        body.put("max_tokens", 2048);
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(objectMapper.createObjectNode()
                .put("role", "user")
                .put("content", dynamicPrompt));
        addHistoryMessages(messages, history);
        body.set("messages", messages);
    }

    private void buildDefaultRequestBody(ObjectNode body, String model, String dynamicPrompt, List<MessageDto> history) {
        ArrayNode messages = objectMapper.createArrayNode();
        messages.add(
                objectMapper.createObjectNode()
                        .put("role", "system")
                        .put(CONTENT_KEY, dynamicPrompt)
        );
        addHistoryMessages(messages, history);

        body.set("messages", messages);
        body.put("model", model);

        if (isReasoningOrNewModel(model)) {
            body.put("max_completion_tokens", 4096);
        } else {
            body.put("max_tokens", 2048);
        }
    }

    private void addSystemMessageForGemini(ArrayNode contents, String dynamicPrompt) {
        contents.add(
                objectMapper.createObjectNode()
                        .put("role", "user")
                        .set(PARTS_KEY,
                                objectMapper.createArrayNode()
                                        .add(objectMapper.createObjectNode()
                                                .put("text", dynamicPrompt)))
        );
    }

    private void addHistoryMessagesForGemini(ArrayNode contents, List<MessageDto> history) {
        for (MessageDto message : history) {
            if (message.content() == null || message.role() == null) {
                log.warn("Invalid message data: {}", message);
                continue;
            }
            contents.add(
                    objectMapper.createObjectNode()
                            .put("role", message.role())
                            .set(PARTS_KEY,
                                    objectMapper.createArrayNode()
                                            .add(objectMapper.createObjectNode()
                                                    .put("text", message.content())))
            );
        }
    }

    private void addHistoryMessages(ArrayNode messages, List<MessageDto> history) {
        for (MessageDto message : history) {
            if (message.content() == null || message.role() == null) {
                log.warn("Invalid message data: {}", message);
                continue;
            }
            messages.add(
                    objectMapper.createObjectNode()
                            .put("role", message.role())
                            .put(CONTENT_KEY, message.content())
            );
        }
    }

    @Data
    public static class ReviewResult {
        private String generalFeedback;
        private List<InlineComment> inlineComments;
    }

    public ReviewResult reviewFiles(List<FileData> files, String aiName, String model, List<String> aspects) {
        ReviewResult result = new ReviewResult();
        result.setInlineComments(new ArrayList<>());

        if (files == null || files.isEmpty()) {
            log.warn("No files provided for review");
            result.setGeneralFeedback("Error: No files provided for review");
            return result;
        }
        if (aspects == null || aspects.isEmpty()) {
            log.warn("No aspects provided for review");
            result.setGeneralFeedback("Error: No aspects provided for review");
            return result;
        }

        try {
            AiProperties.Provider provider = selectProvider(aiName);
            String apiUrl = provider.getApiUrl();
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            ObjectNode body = objectMapper.createObjectNode();

            if (isGemini(aiName)) {
                apiUrl = apiUrl + "?key=" + provider.getApiKey();
                ArrayNode contents = buildGeminiContents(files, aspects);
                body.set("contents", contents);
                body.set("generationConfig", objectMapper.createObjectNode()
                        .put("temperature", 0.7)
                        .put("maxOutputTokens", 4096));
            } else if (isAnthropic(aiName)) {
                headers.set("x-api-key", provider.getApiKey());
                headers.set("anthropic-version", "2023-06-01");

                body.put("model", model);
                body.put("max_tokens", 4096);

                ArrayNode messages = objectMapper.createArrayNode();
                messages.add(objectMapper.createObjectNode()
                        .put("role", "user")
                        .put("content", buildSystemPrompt(aspects)));

                for (FileData file : files) {
                    if (file == null || file.getPath() == null || file.getContent() == null) {
                        log.warn("Invalid file data: {}", file);
                        continue;
                    }
                    messages.add(objectMapper.createObjectNode()
                            .put("role", "user")
                            .put("content", "File: " + file.getPath() + "\n```java\n" + file.getContent() + "\n```"));
                }

                body.set("messages", messages);
            } else {
                headers.setBearerAuth(provider.getApiKey());

                body.put("model", model);
                ArrayNode messages = objectMapper.createArrayNode();

                String dynamicPrompt = buildSystemPrompt(aspects);
                messages.add(objectMapper.createObjectNode()
                        .put("role", "system")
                        .put(CONTENT_KEY, dynamicPrompt));

                for (FileData file : files) {
                    if (file == null || file.getPath() == null || file.getContent() == null) {
                        log.warn("Invalid file data: {}", file);
                        continue;
                    }
                    messages.add(objectMapper.createObjectNode()
                            .put("role", "user")
                            .put(CONTENT_KEY, "File: " + file.getPath() + "\n```java\n" + file.getContent() + "\n```"));
                }
                body.set("messages", messages);

                if (isReasoningOrNewModel(model)) {
                    body.put("max_completion_tokens", 4096);
                } else {
                    body.put("max_tokens", 4096);
                }
            }

            HttpEntity<String> request = new HttpEntity<>(body.toString(), headers);
            ResponseEntity<String> responseEntity =
                    restTemplate.exchange(apiUrl, HttpMethod.POST, request, String.class);

            String responseBody = responseEntity.getBody();
            if (responseBody == null || responseBody.isBlank()) {
                result.setGeneralFeedback("Error: Empty response body from " + aiName);
                return result;
            }
            return parseResponse(responseBody, aiName);

        } catch (Exception e) {
            log.error("Error during {} review: {}", aiName, e.getMessage(), e);
            result.setGeneralFeedback("Error during " + aiName + " review: " + e.getMessage());
            return result;
        }
    }

    private String buildSystemPrompt(List<String> aspects) {
        StringBuilder sb = new StringBuilder(
                """
                        You are an expert senior code reviewer specializing in Java and modern front-end development.
                        Provide feedback in two parts: general feedback and inline comments.

                        ### General Feedback
                        Respond with the specified aspect sections below, in the order listed, using Markdown headings and concise bullet points.
                        Do NOT include any additional titles or extraneous text.
                        Focus exclusively on actionable feedback for each aspect.
                        """
        );
        for (int i = 0; i < aspects.size(); i++) {
            sb.append("#### ").append(i + 1).append(". ").append(aspects.get(i)).append("\n");
        }

        sb.append("#### ").append(aspects.size() + 1).append(". Rate\n")
                .append("""
                        Finally, on the next line, output ONLY a single integer between 1 and 100 representing the overall quality of the pull request,
                        followed by one concise sentence justifying the score. Format:
                        Score: <number> - <short explanation>
                        """);

        sb.append(
                """
                        Inline Comments
                        For each file, provide specific, concise comments tied to exact line numbers where improvements are needed.
                        Use the following JSON format for inline comments:
                        ```json
                        [
                          {
                            "path": "file/path",
                            "lineNumber": 42,
                            "comment": "Short, actionable comment (1 sentence) - (Your ai Name and model)."
                          }
                        ]
                        ```
                        Ensure line numbers are accurate based on the provided file content.
                        If no inline comments are needed for a file, return an empty array.
                        """
        );
        return sb.toString();
    }

    private ReviewResult parseResponse(String response, String aiName) {
        ReviewResult result = new ReviewResult();
        result.setInlineComments(new ArrayList<>());

        try {
            JsonNode root = objectMapper.readTree(response);

            String content = extractContent(root, aiName);

            if (content == null || content.isBlank()) {
                result.setGeneralFeedback("AI returned empty content");
                log.warn("AI returned empty content for {}", aiName);
                return result;
            }

            log.info("AI raw response length: {} characters", content.length());

            int inputTokens = estimateTokens(response);
            int outputTokens = estimateTokens(content);
            double costUsd = calculateUsdCost(aiName, "unknown", inputTokens, outputTokens);

            String costBlock = """

                    ### Estimated Cost
                     Tokens: %d , Total: $%.4f USD
                    """.formatted(inputTokens+outputTokens, costUsd);

            Pattern pattern = Pattern.compile("```json\\s*([\\s\\S]*?)\\s*```", Pattern.DOTALL);
            Matcher matcher = pattern.matcher(content);

            String generalFeedback;

            if (matcher.find()) {
                generalFeedback = content.substring(0, matcher.start()).trim();
                String jsonBlock = matcher.group(1).trim();

                try {
                    ArrayNode array = objectMapper.readValue(jsonBlock, ArrayNode.class);
                    int validCount = 0;

                    for (JsonNode node : array) {
                        if (!node.isObject()) continue;

                        String path = node.path("path").asText(null);
                        int line = node.path("lineNumber").asInt(-1);
                        String comment = node.path("comment").asText(null);

                        if (path != null && !path.isBlank() && line >= 1 && comment != null && !comment.isBlank()) {
                            result.getInlineComments().add(new InlineComment(path.trim(), line, comment.trim()));
                            validCount++;
                        }
                    }

                    log.info("Parsed {} valid inline comments", validCount);
                } catch (Exception e) {
                    log.warn("Failed to parse inline comments JSON", e);
                }
            } else {
                generalFeedback = content.trim();

                try {
                    JsonNode rootNode = objectMapper.readTree(content.trim());
                    if (rootNode.isArray()) {
                        int validCount = 0;

                        for (JsonNode node : rootNode) {
                            if (!node.isObject()) continue;

                            String path = node.path("path").asText(null);
                            int line = node.path("lineNumber").asInt(-1);
                            String comment = node.path("comment").asText(null);

                            if (path != null && !path.isBlank() && line >= 1 && comment != null && !comment.isBlank()) {
                                result.getInlineComments().add(new InlineComment(path.trim(), line, comment.trim()));
                                validCount++;
                            }
                        }

                        log.info("Fallback parsing: found {} inline comments (pure JSON)", validCount);
                        generalFeedback = "No general feedback section found (response was pure JSON)";
                    }
                } catch (Exception ignored) {

                }
            }

            if (generalFeedback == null) generalFeedback = "";
            String trimmedCost = costBlock.trim();
            if (!generalFeedback.trim().endsWith(trimmedCost)) {
                generalFeedback = (generalFeedback.isBlank() ? "" : generalFeedback + "\n") + trimmedCost;
            }

            result.setGeneralFeedback(generalFeedback.isBlank() ? "No feedback extracted" : generalFeedback.trim());

        } catch (Exception e) {
            log.error("Critical parsing error in parseResponse", e);
            result.setGeneralFeedback("Parsing error: " + e.getMessage());
        }

        log.info("parseResponse finished → general feedback length: {}, inline comments count: {}",
                result.getGeneralFeedback() != null ? result.getGeneralFeedback().length() : 0,
                result.getInlineComments().size());

        return result;
    }

    private ArrayNode buildGeminiContents(List<FileData> files, List<String> aspects) {
        ArrayNode contents = objectMapper.createArrayNode();

        contents.add(objectMapper.createObjectNode()
                .put("role", "user")
                .set(PARTS_KEY, objectMapper.createArrayNode()
                        .add(objectMapper.createObjectNode().put("text", buildSystemPrompt(aspects)))));

        for (FileData file : files) {
            if (file == null || file.getContent() == null || file.getPath() == null) {
                log.warn("Invalid file data: {}", file);
                continue;
            }
            contents.add(objectMapper.createObjectNode()
                    .put("role", "user")
                    .set(PARTS_KEY, objectMapper.createArrayNode()
                            .add(objectMapper.createObjectNode()
                                    .put("text", "File: " + file.getPath() + "\n```java\n" + file.getContent() + "\n```"))));
        }

        return contents;
    }

    private AiProperties.Provider selectProvider(String aiName) {
        if (aiName == null) {
            throw new CodeReviewServiceException("AI name must not be null");
        }
        return switch (aiName.toLowerCase()) {
            case StringConstants.CHATGPT -> properties.getChatgpt();
            case StringConstants.ANTHROPIC -> properties.getAnthropic();
            case StringConstants.GEMINI -> properties.getGemini();
            default -> throw new CodeReviewServiceException("Unknown AI: " + aiName);
        };
    }

    private boolean isGemini(String aiName) {
        return StringConstants.GEMINI.equalsIgnoreCase(aiName);
    }

    private boolean isAnthropic(String aiName) {
        return StringConstants.ANTHROPIC.equalsIgnoreCase(aiName);
    }

    /**
     * Extracts content from the AI response based on the provider.
     */
    private String extractContent(String response, String aiName) {
        try {
            JsonNode root = objectMapper.readTree(response);
            return extractContent(root, aiName);
        } catch (Exception e) {
            throw new CodeReviewServiceException("Failed to parse response from " + aiName, e);
        }
    }

    private String extractContent(JsonNode root, String aiName) {
        try {
            if (root == null) return "";

            if (isGemini(aiName)) {
                JsonNode textNode = root.path("candidates")
                        .path(0)
                        .path("content")
                        .path("parts")
                        .path(0)
                        .path("text");
                return textNode.asText("");
            }

            if (isAnthropic(aiName)) {
                JsonNode textNode = root.path("content").path(0).path("text");
                return textNode.asText("");
            }

            JsonNode textNode = root.path("choices")
                    .path(0)
                    .path("message")
                    .path("content");
            return textNode.asText("");

        } catch (Exception e) {
            throw new CodeReviewServiceException("Failed to extract content from " + aiName, e);
        }
    }

    private boolean isReasoningOrNewModel(String model) {
        if (model == null) return false;
        String lower = model.toLowerCase();
        return lower.startsWith("o1")
                || lower.startsWith("o3")
                || lower.startsWith("o4")
                || lower.startsWith("gpt-5")
                || lower.contains("thinking")
                || lower.contains("pro")
                || lower.contains("reasoning");
    }

    private int estimateTokens(String text) {
        if (text == null || text.isBlank()) return 0;
        return Math.max(1, text.length() / 4);
    }

    private double calculateUsdCost(String aiName, String model, int inputTokens, int outputTokens) {
        double inputPricePer1k;
        double outputPricePer1k;

        String lowerAiName = aiName.toLowerCase();

        if (lowerAiName.contains(StringConstants.CHATGPT) || lowerAiName.contains("openai")) {
            inputPricePer1k  = StringConstants.PRICE_CHATGPT_INPUT_PER_1K;
            outputPricePer1k = StringConstants.PRICE_CHATGPT_OUTPUT_PER_1K;

        } else if (lowerAiName.contains(StringConstants.ANTHROPIC)) {
            inputPricePer1k  = StringConstants.PRICE_ANTHROPIC_INPUT_PER_1K;
            outputPricePer1k = StringConstants.PRICE_ANTHROPIC_OUTPUT_PER_1K;

            if (model != null && model.toLowerCase().contains("opus")) {
                inputPricePer1k  = StringConstants.PRICE_ANTHROPIC_OPUS_INPUT_PER_1K;
                outputPricePer1k = StringConstants.PRICE_ANTHROPIC_OPUS_OUTPUT_PER_1K;
            }

        } else if (lowerAiName.contains(StringConstants.GEMINI)) {
            inputPricePer1k  = StringConstants.PRICE_GEMINI_INPUT_PER_1K;
            outputPricePer1k = StringConstants.PRICE_GEMINI_OUTPUT_PER_1K;

        } else {
            inputPricePer1k  = StringConstants.PRICE_DEFAULT_INPUT_PER_1K;
            outputPricePer1k = StringConstants.PRICE_DEFAULT_OUTPUT_PER_1K;
        }

        double inputCost  = (inputTokens  / 1000.0) * inputPricePer1k;
        double outputCost = (outputTokens / 1000.0) * outputPricePer1k;

        return inputCost + outputCost;
    }
}
