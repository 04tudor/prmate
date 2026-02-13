package com.review.reviewservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.dto.bitbucket.InlineComment;
import com.review.reviewservice.dto.bitbucket.ReviewResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Slf4j
@Component
@RequiredArgsConstructor
public class ReviewResponseService {

    private final ObjectMapper objectMapper;

    public ReviewResult process(String rawResponse, String aiName, BigDecimal cost, int inputTokens, int outputTokens, List<FileData> files) {
        ReviewResult result = new ReviewResult();
        result.setInlineComments(new ArrayList<>());
        result.setCost(cost);
        result.setInputTokens(inputTokens);
        result.setOutputTokens(outputTokens);

        String content = extractContent(rawResponse, aiName);
        if (content == null || content.isBlank()) {
            result.setGeneralFeedback("AI returned empty content");
            return result;
        }

        List<InlineComment> parsed = parseInlineComments(content);
        List<InlineComment> validated = validateInlineComments(parsed, files);

        String feedbackWithoutJson = removeJsonBlock(content);
        String finalFeedback = appendCostBlock(feedbackWithoutJson, inputTokens + outputTokens, cost);

        result.setGeneralFeedback(finalFeedback.isBlank() ? "No feedback extracted" : finalFeedback.trim());
        result.setInlineComments(validated);

        return result;
    }

    public int[] extractUsage(String rawResponse, String aiName) {
        try {
            JsonNode root = objectMapper.readTree(rawResponse);

            if (aiName.equalsIgnoreCase(StringConstants.GEMINI)) {
                JsonNode usage = root.path("usageMetadata");
                return new int[]{
                        usage.path("promptTokenCount").asInt(0),
                        usage.path("candidatesTokenCount").asInt(0)
                };
            } else if (aiName.equalsIgnoreCase(StringConstants.ANTHROPIC)) {
                JsonNode usage = root.path("usage");
                return new int[]{
                        usage.path("input_tokens").asInt(0),
                        usage.path("output_tokens").asInt(0)
                };
            } else {
                JsonNode usage = root.path("usage");
                return new int[]{
                        usage.path("prompt_tokens").asInt(0),
                        usage.path("completion_tokens").asInt(0)
                };
            }
        } catch (Exception e) {
            log.error("Cannot extract usage for {}: {}", aiName, e.getMessage());
            return new int[]{0, estimateOutputTokens(extractContent(rawResponse, aiName))};
        }
    }

    /**
     * Extracts content from AI response for project audit.
     * This is a public version of extractContent for use by ProjectAnalysisService.
     */
    public String extractContentForAudit(String response, String aiName) {
        return extractContent(response, aiName);
    }

    private String extractContent(String response, String aiName) {
        try {
            JsonNode root = objectMapper.readTree(response);

            if (aiName.equalsIgnoreCase(StringConstants.GEMINI)) {
                return root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
            }
            if (aiName.equalsIgnoreCase(StringConstants.ANTHROPIC)) {
                return root.path("content").path(0).path("text").asText("");
            }
            return root.path("choices").path(0).path("message").path("content").asText("");
        } catch (Exception e) {
            log.error("Failed to extract content for {}: {}", aiName, e.getMessage());
            return "";
        }
    }

    private List<InlineComment> parseInlineComments(String content) {
        List<InlineComment> comments = new ArrayList<>();

        if (content == null || content.isBlank()) {
            return comments;
        }

        Pattern fencedPattern = Pattern.compile("```json\\s*([\\s\\S]*?)\\s*```", Pattern.DOTALL);
        Matcher fencedMatcher = fencedPattern.matcher(content);

        String jsonStr = null;
        if (fencedMatcher.find()) {
            jsonStr = fencedMatcher.group(1).trim();
        } else {
            jsonStr = extractRawJson(content);
        }

        if (jsonStr == null || jsonStr.isEmpty()) {
            return comments;
        }

        try {
            JsonNode node = objectMapper.readTree(jsonStr);
            JsonNode array = node.isArray() ? node : null;

            if (array == null) {
                if (node.isObject()) {
                    array = objectMapper.createArrayNode().add(node);
                } else {
                    log.error("JSON is neither array nor object. Type: {}", node.getNodeType());
                    return comments;
                }
            }

            for (JsonNode item : array) {
                if (!item.isObject()) {
                    continue;
                }

                String path = item.path("path").asText(null);
                int line = item.path("lineNumber").asInt(-1);
                String comment = item.path("comment").asText(null);

                if (path != null && !path.isBlank() && line >= 1 && comment != null && !comment.isBlank()) {
                    comments.add(new InlineComment(path.trim(), line, comment.trim()));
                }
            }

        } catch (Exception e) {
            log.error("JSON parsing FAILED: {}", e.getMessage());
            if (e.getCause() != null) {
                log.error("Caused by: {}", e.getCause().getMessage());
            }
        }

        return comments;
    }

    private String extractRawJson(String content) {
        Pattern arrayPattern = Pattern.compile("(\\[\\s*\\{[\\s\\S]*?\\}\\s*\\])", Pattern.DOTALL);
        Matcher arrayMatcher = arrayPattern.matcher(content);

        if (arrayMatcher.find()) {
            return arrayMatcher.group(1).trim();
        }

        Pattern objectPattern = Pattern.compile("(\\{[\\s\\S]*?\\})", Pattern.DOTALL);
        Matcher objectMatcher = objectPattern.matcher(content);

        if (objectMatcher.find()) {
            String candidate = objectMatcher.group(1).trim();
            if (candidate.contains("\"path\"") && candidate.contains("lineNumber")) {
                return candidate;
            }
        }

        return "";
    }

    private String removeJsonBlock(String content) {
        if (content == null || content.isEmpty()) {
            return "";
        }

        Pattern pattern = Pattern.compile("```json\\s*[\\s\\S]*?\\s*```", Pattern.DOTALL);
        String result = pattern.matcher(content).replaceAll("").trim();

        result = result.replaceAll("(?i)inline\\s+comments?\\s*:?\\s*$", "").trim();
        result = result.replaceAll("\\[\\s*\\{[\\s\\S]*?\\}\\s*\\]", "").trim();

        return result;
    }

    private List<InlineComment> validateInlineComments(List<InlineComment> comments, List<FileData> files) {
        if (comments.isEmpty()) {
            return List.of();
        }

        Map<String, Integer> lineCounts = files.stream()
                .filter(f -> f.getPath() != null && f.getContent() != null)
                .collect(Collectors.toMap(
                        f -> normalizePath(f.getPath()),
                        f -> f.getContent().split("\n").length,
                        (a, b) -> a
                ));

        List<InlineComment> valid = new ArrayList<>();

        for (InlineComment c : comments) {
            String normPath = normalizePath(c.path());
            Integer maxLine = lineCounts.get(normPath);

            if (maxLine == null || c.lineNumber() < 1 || c.lineNumber() > maxLine) {
                continue;
            }

            valid.add(c);
        }

        return valid;
    }

    private String normalizePath(String path) {
        if (path == null) {
            return "";
        }
        return path.trim()
                .replaceAll("^/+", "")
                .replaceAll("\\\\", "/");
    }

    private String appendCostBlock(String feedback, int totalTokens, BigDecimal cost) {
        if (feedback == null) {
            feedback = "";
        }

        String costBlock = "\n\n### Estimated Cost\nTokens: %d , Total: $%.3f USD"
                .formatted(totalTokens, cost);

        if (feedback.trim().endsWith(costBlock.trim())) {
            return feedback;
        }
        return feedback + costBlock;
    }

    private int estimateOutputTokens(String content) {
        if (content == null) {
            return 1;
        }
        return Math.max(1, content.length() / 4);
    }
}