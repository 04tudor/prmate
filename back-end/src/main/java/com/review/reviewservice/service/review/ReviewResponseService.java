package com.review.reviewservice.service.review;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FileData;
import com.review.reviewservice.dto.InlineComment;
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
        if (content.isBlank()) {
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
            log.warn("Cannot extract usage for {}: {}", aiName, e.getMessage());
            return new int[]{0, estimateOutputTokens(extractContent(rawResponse, aiName))};
        }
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
            log.warn("Failed to extract content for {}: {}", aiName, e.getMessage());
            return "";
        }
    }

    private List<InlineComment> parseInlineComments(String content) {
        List<InlineComment> comments = new ArrayList<>();

        Pattern pattern = Pattern.compile("```json\\s*([\\s\\S]*?)\\s*```", Pattern.DOTALL);
        Matcher matcher = pattern.matcher(content);

        String jsonStr;
        if (matcher.find()) {
            jsonStr = matcher.group(1).trim();
        } else {
            jsonStr = content.trim();
        }

        if (jsonStr.isEmpty()) return comments;

        try {
            JsonNode node = objectMapper.readTree(jsonStr);
            JsonNode array = node.isArray() ? node : null;

            if (array == null) {
                if (node.isObject()) {
                    // single object fallback (rare)
                    array = objectMapper.createArrayNode().add(node);
                } else {
                    return comments;
                }
            }

            for (JsonNode item : array) {
                if (!item.isObject()) continue;
                String path = item.path("path").asText(null);
                int line = item.path("lineNumber").asInt(-1);
                String comment = item.path("comment").asText(null);

                if (path != null && !path.isBlank() && line >= 1 && comment != null && !comment.isBlank()) {
                    comments.add(new InlineComment(path.trim(), line, comment.trim()));
                }
            }
        } catch (Exception e) {
            log.warn("JSON parsing failed for inline comments", e);
        }

        return comments;
    }


    private String removeJsonBlock(String content) {
        Pattern pattern = Pattern.compile("```json\\s*[\\s\\S]*?\\s*```", Pattern.DOTALL);
        Matcher matcher = pattern.matcher(content);

        String result = matcher.replaceAll("").trim();

        result = result.replaceAll("(?i)inline\\s+comments?\\s*:?\\s*$", "").trim();

        return result;
    }

    private List<InlineComment> validateInlineComments(List<InlineComment> comments, List<FileData> files) {
        if (comments.isEmpty()) return List.of();

        Map<String, Integer> lineCounts = files.stream()
                .filter(f -> f.getPath() != null && f.getContent() != null)
                .collect(Collectors.toMap(
                        f -> f.getPath().trim().replaceAll("^/+", ""),
                        f -> f.getContent().split("\n").length,
                        (a, b) -> a
                ));

        List<InlineComment> valid = new ArrayList<>();

        for (InlineComment c : comments) {
            String normPath = c.path().trim().replaceAll("^/+", "");
            Integer maxLine = lineCounts.get(normPath);
            if (maxLine == null) {
                log.warn("File not found for comment: {}", c.path());
                continue;
            }
            if (c.lineNumber() < 1 || c.lineNumber() > maxLine) {
                log.warn("Invalid line {} for file {} (max {})", c.lineNumber(), c.path(), maxLine);
                continue;
            }
            valid.add(c);
        }

        log.info("Validated {}/{} inline comments", valid.size(), comments.size());
        return valid;
    }

    private String appendCostBlock(String feedback, int totalTokens, BigDecimal cost) {
        String costBlock = "\n\n### Estimated Cost\nTokens: %d , Total: $%.3f USD"
                .formatted(totalTokens, cost);

        if (feedback.trim().endsWith(costBlock.trim())) {
            return feedback;
        }
        return feedback + costBlock;
    }

    private int estimateOutputTokens(String content) {
        return Math.max(1, content.length() / 4);
    }

}