package com.review.reviewservice.service.review;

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

        String result = content;

        log.debug("Removing JSON blocks from content of length {}", content.length());


        result = result.replaceAll("```json\\s*\\n?[\\s\\S]*?\\n?```", "").trim();
        result = result.replaceAll("```\\s*\\n?\\s*\\[\\s*\\{[\\s\\S]*?\\}\\s*\\]\\s*\\n?```", "").trim();

        result = removeInlineCommentsJsonArray(result);

        result = result.replaceAll("(?im)^\\s*#+\\s*inline\\s+comments?\\s*:?\\s*$", "").trim();
        result = result.replaceAll("(?im)^\\s*inline\\s+comments?\\s*:?\\s*$", "").trim();
        result = result.replaceAll("(?im)^\\s*\\*\\*inline\\s+comments?\\*\\*\\s*:?\\s*$", "").trim();

        result = result.replaceAll("\\n{3,}", "\n\n").trim();

        if (result.contains("\"lineNumber\"") || result.contains("\"path\"")) {
            log.warn("JSON may still be present in feedback after removal attempt");
        }

        return result;
    }


    private String removeInlineCommentsJsonArray(String content) {
        if (content == null || content.isEmpty()) {
            return content;
        }

        StringBuilder sb = new StringBuilder(content);
        int removalCount = 0;

        int startIdx = 0;
        while ((startIdx = findJsonArrayStart(sb.toString(), startIdx)) != -1) {
            int endIdx = findMatchingBracket(sb.toString(), startIdx);
            if (endIdx == -1) {
                log.warn("Found JSON array start at {} but no matching bracket", startIdx);
                break;
            }

            String jsonCandidate = sb.substring(startIdx, endIdx + 1);

            if (looksLikeInlineCommentsArray(jsonCandidate)) {
                log.debug("Removing inline comments JSON array ({} chars) at position {}",
                        jsonCandidate.length(), startIdx);
                sb.delete(startIdx, endIdx + 1);
                removalCount++;
            } else {
                startIdx = endIdx + 1;
            }
        }

        if (removalCount > 0) {
            log.info("Removed {} inline comments JSON array(s) from feedback", removalCount);
        }

        return sb.toString();
    }

    private int findJsonArrayStart(String content, int fromIndex) {
        int idx = content.indexOf('[', fromIndex);
        while (idx != -1) {
            int closeIdx = findMatchingBracket(content, idx);
            if (closeIdx != -1) {
                String arrayContent = content.substring(idx, closeIdx + 1);
                if (arrayContent.contains("\"path\"") &&
                    arrayContent.contains("\"lineNumber\"") &&
                    arrayContent.contains("\"comment\"")) {
                    return idx;
                }
            }
            idx = content.indexOf('[', idx + 1);
        }
        return -1;
    }

    private int findMatchingBracket(String content, int openBracketIndex) {
        int depth = 0;
        for (int i = openBracketIndex; i < content.length(); i++) {
            char c = content.charAt(i);
            if (c == '[') {
                depth++;
            } else if (c == ']') {
                depth--;
                if (depth == 0) {
                    return i;
                }
            }
        }
        return -1;
    }

    private boolean looksLikeInlineCommentsArray(String json) {
        return json.contains("\"path\"")
            && json.contains("\"lineNumber\"")
            && json.contains("\"comment\"");
    }

    private List<InlineComment> validateInlineComments(List<InlineComment> comments, List<FileData> files) {
        if (comments.isEmpty()) {
            return List.of();
        }

        Map<String, FileData> fileMap = files.stream()
                .filter(f -> f.getPath() != null && f.getContent() != null)
                .collect(Collectors.toMap(
                        f -> normalizePath(f.getPath()),
                        f -> f,
                        (a, b) -> a
                ));

        List<InlineComment> valid = new ArrayList<>();

        for (InlineComment c : comments) {
            String normPath = normalizePath(c.path());
            FileData file = fileMap.get(normPath);

            if (file == null) {
                log.warn("Inline comment skipped - file not found: {}", normPath);
                continue;
            }

            String[] lines = file.getContent().split("\n", -1);
            int maxLine = lines.length;
            int originalLine = c.lineNumber();

            if (originalLine < 1 || originalLine > maxLine) {
                log.warn("Inline comment skipped - line {} out of bounds for {} (max: {})",
                        originalLine, normPath, maxLine);
                continue;
            }

            int targetLine = originalLine;

            if (file.hasDiffMapping()) {
                if (!file.isLineCommentable(originalLine)) {
                    int nearestLine = file.findNearestCommentableLine(originalLine, 5);

                    if (nearestLine == -1) {
                        log.warn("Inline comment skipped - line {} not in diff and no nearby commentable line for {}",
                                originalLine, normPath);
                        continue;
                    }

                    log.info("Adjusted inline comment from line {} to nearest commentable line {} for {}",
                            originalLine, nearestLine, normPath);
                    targetLine = nearestLine;
                }
            }

            String targetLineContent = lines[targetLine - 1].trim();
            if (targetLineContent.isEmpty()) {
                int adjustedLine = findNonEmptyLine(lines, targetLine, file);
                if (adjustedLine == -1) {
                    log.warn("Inline comment skipped - target line {} is empty for {}", targetLine, normPath);
                    continue;
                }
                targetLine = adjustedLine;
            }

            log.debug("Validated inline comment: {} line {} -> {}", normPath, originalLine, targetLine);
            valid.add(new InlineComment(c.path(), targetLine, c.comment()));
        }

        log.info("Validated {} of {} inline comments", valid.size(), comments.size());
        return valid;
    }

    /**
     * Finds a non-empty line near the given line number  is  commentable.
     */

    private int findNonEmptyLine(String[] lines, int startLine, FileData file) {
        if (startLine >= 1 && startLine <= lines.length) {
            String content = lines[startLine - 1].trim();
            if (!content.isEmpty() && isValidCommentTarget(content)) {
                return startLine;
            }
        }

        for (int i = startLine; i <= Math.min(lines.length, startLine + 3); i++) {
            String content = lines[i - 1].trim();
            if (!content.isEmpty() && isValidCommentTarget(content)) {
                if (!file.hasDiffMapping() || file.isLineCommentable(i)) {
                    return i;
                }
            }
        }

        for (int i = startLine - 1; i >= Math.max(1, startLine - 3); i--) {
            String content = lines[i - 1].trim();
            if (!content.isEmpty() && isValidCommentTarget(content)) {
                if (!file.hasDiffMapping() || file.isLineCommentable(i)) {
                    return i;
                }
            }
        }

        return -1;
    }

    private boolean isValidCommentTarget(String line) {
        String trimmed = line.trim();

        if (trimmed.isEmpty()) {
            return false;
        }

        if (trimmed.matches("^[{}();,]$")) {
            return false;
        }

        if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
            return false;
        }


        return true;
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