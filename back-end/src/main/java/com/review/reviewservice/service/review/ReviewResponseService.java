package com.review.reviewservice.service.review;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.dto.bitbucket.InlineComment;
import com.review.reviewservice.dto.bitbucket.ReviewResult;
import com.review.reviewservice.service.ai.AnthropicResponseParser;
import com.review.reviewservice.service.ai.GeminiResponseParser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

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
        logCompletionMetadata(rawResponse, aiName, inputTokens, outputTokens);
        boolean truncated = isResponseTruncated(rawResponse, aiName);
        if (content == null || content.isBlank()) {
            result.setSuccess(false);
            result.setGeneralFeedback(truncated
                    ? "AI response reached the output token limit without usable review content"
                    : "AI returned empty content");
            return result;
        }

        List<InlineComment> parsed = parseInlineComments(content);
        List<InlineComment> validated = validateInlineComments(parsed, files);
        List<InlineComment> deduplicated = deduplicateInlineComments(validated);

        String feedbackWithoutJson = removeJsonBlock(content);
        if (feedbackWithoutJson.isBlank() && deduplicated.isEmpty()) {
            result.setSuccess(false);
            result.setGeneralFeedback("AI returned no general review text");
            return result;
        }
        String finalFeedback = appendCostBlock(feedbackWithoutJson, inputTokens + outputTokens, cost);

        result.setGeneralFeedback(finalFeedback.isBlank() ? "No feedback extracted" : finalFeedback.trim());
        result.setInlineComments(deduplicated);
        result.setIncomplete(truncated);
        result.setSuccess(!truncated);

        log.info("Processed review: {} inline comments, feedback {} chars", deduplicated.size(), finalFeedback.length());
        return result;
    }

    private void logCompletionMetadata(String response, String aiName, int inputTokens, int outputTokens) {
        try {
            JsonNode root = objectMapper.readTree(response);
            List<String> blockTypes = new ArrayList<>();
            root.path("content").forEach(block -> blockTypes.add(block.path("type").asText("unknown")));
            String reason = root.path("stop_reason").asText(
                    root.path("choices").path(0).path("finish_reason").asText(
                            root.path("candidates").path(0).path("finishReason").asText(
                                    root.path("status").asText("unknown"))));
            log.info("AI completion: provider={}, reason={}, contentTypes={}, inputTokens={}, outputTokens={}",
                    aiName, reason, blockTypes, inputTokens, outputTokens);
        } catch (Exception e) {
            log.warn("Cannot read completion metadata for {}: {}", aiName, e.getClass().getSimpleName());
        }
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
                if (isOpenAiResponsesApiResponse(root)) {
                    JsonNode usage = root.path("usage");
                    return new int[]{
                            usage.path("input_tokens").asInt(0),
                            usage.path("output_tokens").asInt(0)
                    };
                }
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

    public boolean isResponseTruncated(String response, String aiName) {
        try {
            JsonNode root = objectMapper.readTree(response);

            if (aiName.equalsIgnoreCase(StringConstants.GEMINI)) {
                return "MAX_TOKENS".equalsIgnoreCase(
                        root.path("candidates").path(0).path("finishReason").asText()
                );
            }
            if (aiName.equalsIgnoreCase(StringConstants.ANTHROPIC)) {
                return "max_tokens".equalsIgnoreCase(root.path("stop_reason").asText());
            }
            if (isOpenAiResponsesApiResponse(root)) {
                return "incomplete".equalsIgnoreCase(root.path("status").asText())
                        && "max_output_tokens".equalsIgnoreCase(root.path("incomplete_details").path("reason").asText());
            }
            return "length".equalsIgnoreCase(
                    root.path("choices").path(0).path("finish_reason").asText()
            );
        } catch (Exception e) {
            log.warn("Cannot determine completion reason for {}: {}", aiName, e.getMessage());
            return false;
        }
    }

    private String extractContent(String response, String aiName) {
        try {
            JsonNode root = objectMapper.readTree(response);

            if (aiName.equalsIgnoreCase(StringConstants.GEMINI)) {
                return GeminiResponseParser.extractText(root);
            }
            if (aiName.equalsIgnoreCase(StringConstants.ANTHROPIC)) {
                return AnthropicResponseParser.extractText(root);
            }
            if (isOpenAiResponsesApiResponse(root)) {
                return extractOpenAiResponsesContent(root);
            }
            return root.path("choices").path(0).path("message").path("content").asText("");
        } catch (Exception e) {
            log.error("Failed to extract content for {}: {}", aiName, e.getMessage());
            return "";
        }
    }

    private boolean isOpenAiResponsesApiResponse(JsonNode root) {
        return "response".equalsIgnoreCase(root.path("object").asText())
                || root.has("output");
    }

    private String extractOpenAiResponsesContent(JsonNode root) {
        JsonNode output = root.path("output");
        if (!output.isArray()) {
            return "";
        }

        StringBuilder sb = new StringBuilder();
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
                    String text = part.path("text").asText("");
                    if (!text.isBlank()) {
                        if (!sb.isEmpty()) {
                            sb.append("\n");
                        }
                        sb.append(text);
                    }
                }
            }
        }
        return sb.toString();
    }

    private List<InlineComment> parseInlineComments(String content) {
        List<InlineComment> comments = new ArrayList<>();

        if (content == null || content.isBlank()) {
            return comments;
        }

        String jsonStr = null;
        Pattern fencedPattern = Pattern.compile("```json\\s*([\\s\\S]*?)\\s*```", Pattern.DOTALL);
        Matcher fencedMatcher = fencedPattern.matcher(content);

        if (fencedMatcher.find()) {
            jsonStr = fencedMatcher.group(1).trim();
        } else {
            jsonStr = extractRawJson(content);
        }

        if (jsonStr == null || jsonStr.isEmpty()) {
            return comments;
        }

        // Repair common JSON issues (truncated responses, trailing commas)
        jsonStr = repairJson(jsonStr);

        try {
            JsonNode node = objectMapper.readTree(jsonStr);
            JsonNode array = node.isArray() ? node : objectMapper.createArrayNode().add(node);

            for (JsonNode item : array) {
                if (!item.isObject()) continue;

                String path = firstText(item, "path", "filePath", "file", "filename");
                int line = firstInt(item, "lineNumber", "line", "startLine", "start_line", "start");
                String comment = firstText(item, "comment", "body", "message", "text");

                if (path != null && !path.isBlank() && line >= 1 && comment != null && !comment.isBlank()) {
                    comments.add(new InlineComment(path.trim(), line, comment.trim()));
                }
            }

            log.info("Parsed {} inline comments", comments.size());

        } catch (Exception e) {
            log.warn("JSON parsing failed, trying regex fallback: {}", e.getMessage());
            comments = extractCommentsWithRegex(jsonStr);
            if (!comments.isEmpty()) {
                log.info("Recovered {} comments via regex", comments.size());
            }
        }

        return comments;
    }

    /**
     * Tries to repair common JSON issues like truncated arrays or trailing commas.
     */
    private String repairJson(String json) {
        if (json == null || json.isEmpty()) {
            return json;
        }

        String repaired = json.trim();

        // Remove trailing commas before ] or }
        repaired = repaired.replaceAll(",\\s*]", "]");
        repaired = repaired.replaceAll(",\\s*}", "}");

        // If array is truncated (no closing bracket), try to close it
        if (repaired.startsWith("[") && !repaired.endsWith("]")) {
            // Find the last complete object
            int lastCloseBrace = repaired.lastIndexOf('}');
            if (lastCloseBrace > 0) {
                repaired = repaired.substring(0, lastCloseBrace + 1) + "]";
                log.debug("Repaired truncated JSON array");
            }
        }

        // If object is truncated (no closing brace), try to close it
        if (repaired.startsWith("{") && !repaired.endsWith("}")) {
            // Check if we have an unclosed string
            int lastQuote = repaired.lastIndexOf('"');
            if (lastQuote > 0) {
                // Add closing quote if needed and close the object
                if (countChar(repaired, '"') % 2 != 0) {
                    repaired = repaired + "\"";
                }
                repaired = repaired + "}";
                log.debug("Repaired truncated JSON object");
            }
        }

        return repaired;
    }

    private int countChar(String s, char c) {
        int count = 0;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == c) count++;
        }
        return count;
    }

    /**
     * Fallback method to extract inline comments using regex when JSON parsing fails.
     */
    private List<InlineComment> extractCommentsWithRegex(String json) {
        List<InlineComment> comments = new ArrayList<>();

        Pattern pattern = Pattern.compile(
            "\"(?:path|filePath|file|filename)\"\\s*:\\s*\"([^\"]+)\"[^}]*" +
            "\"(?:lineNumber|line|startLine|start_line|start)\"\\s*:\\s*(\\d+)[^}]*" +
            "\"(?:comment|body|message|text)\"\\s*:\\s*\"([^\"]+)\"",
            Pattern.DOTALL
        );

        Matcher matcher = pattern.matcher(json);
        while (matcher.find()) {
            String path = matcher.group(1);
            int line = Integer.parseInt(matcher.group(2));
            String comment = matcher.group(3);

            if (path != null && !path.isBlank() && line >= 1 && comment != null && !comment.isBlank()) {
                comments.add(new InlineComment(path.trim(), line, comment.trim()));
            }
        }

        return comments;
    }

    /**
     * Extracts raw JSON array from content using bracket matching.
     * Handles truncated responses where the closing ] is missing.
     */
    private String extractRawJson(String content) {
        if (!containsPathMarker(content) || !containsLineMarker(content)) {
            return null;
        }

        int startIdx = content.indexOf('[');

        while (startIdx != -1) {
            String afterBracket = content.substring(startIdx);
            if (!containsPathMarker(afterBracket) || !containsLineMarker(afterBracket)) {
                startIdx = content.indexOf('[', startIdx + 1);
                continue;
            }

            int endIdx = findMatchingBracketWithStringHandling(content, startIdx);

            if (endIdx != -1) {
                String candidate = content.substring(startIdx, endIdx + 1);
                if (looksLikeInlineCommentsArray(candidate)) {
                    return candidate;
                }
            } else {
                // Try to recover truncated JSON
                String partialJson = extractTruncatedJson(content, startIdx);
                if (partialJson != null) {
                    log.info("Recovered truncated JSON array");
                    return partialJson;
                }
            }

            startIdx = content.indexOf('[', startIdx + 1);
        }

        return null;
    }

    /**
     * Find matching bracket while properly handling strings (ignoring brackets inside quoted strings)
     */
    private int findMatchingBracketWithStringHandling(String content, int openBracketIndex) {
        int depth = 0;
        boolean inString = false;

        for (int i = openBracketIndex; i < content.length(); i++) {
            char c = content.charAt(i);
            char prevChar = (i > 0) ? content.charAt(i - 1) : 0;

            if (c == '"' && prevChar != '\\') {
                inString = !inString;
                continue;
            }

            if (!inString) {
                if (c == '[') {
                    depth++;
                } else if (c == ']') {
                    depth--;
                    if (depth == 0) {
                        return i;
                    }
                }
            }
        }
        return -1;
    }

    /**
     * Attempts to extract a usable JSON array from a truncated response.
     * Finds the last complete JSON object and closes the array.
     */
    private String extractTruncatedJson(String content, int arrayStartIdx) {
        String afterStart = content.substring(arrayStartIdx);

        if (!containsPathMarker(afterStart) || !containsLineMarker(afterStart)) {
            return null;
        }


        int lastCompleteObjEnd = -1;
        int depth = 0;
        boolean inString = false;
        int objStart = -1;

        for (int i = 0; i < afterStart.length(); i++) {
            char c = afterStart.charAt(i);
            char prevChar = (i > 0) ? afterStart.charAt(i - 1) : 0;

            if (c == '"' && prevChar != '\\') {
                inString = !inString;
                continue;
            }

            if (!inString) {
                if (c == '{') {
                    if (depth == 1) {
                        objStart = i;
                    }
                    depth++;
                } else if (c == '}') {
                    depth--;
                    if (depth == 1 && objStart != -1) {
                        String obj = afterStart.substring(objStart, i + 1);
                        if (containsPathMarker(obj) && containsLineMarker(obj) && containsCommentMarker(obj)) {
                            lastCompleteObjEnd = i;
                        }
                    }
                } else if (c == '[') {
                    depth++;
                } else if (c == ']') {
                    depth--;
                }
            }
        }

        if (lastCompleteObjEnd > 0) {
            String truncated = "[" + afterStart.substring(1, lastCompleteObjEnd + 1) + "]";
            truncated = truncated.replaceAll(",\\s*]", "]");
            log.info("Recovered truncated JSON: extracted {} chars, ends at position {}",
                    truncated.length(), lastCompleteObjEnd);
            return truncated;
        }

        return null;
    }

    private String removeJsonBlock(String content) {
        if (content == null || content.isEmpty()) {
            return "";
        }

        String result = content;

        // Remove fenced JSON  blocks
        result = result.replaceAll("```json\\s*\\n?[\\s\\S]*?\\n?```", "").trim();
        result = result.replaceAll("```\\s*\\n?\\s*\\[\\s*\\{[\\s\\S]*?\\}\\s*\\]\\s*\\n?```", "").trim();
        result = result.replaceAll("(?is)```json\\s*\\n?[\\s\\S]*$", "").trim();

        // Remove raw JSON arrays
        result = removeInlineCommentsJsonArray(result);

        // Clean up inline comment headers
        result = result.replaceAll("(?im)^\\s*#+\\s*inline\\s+comments?\\s*:?\\s*$", "").trim();
        result = result.replaceAll("(?im)^\\s*inline\\s+comments?\\s*:?\\s*$", "").trim();
        result = result.replaceAll("(?im)^\\s*\\*\\*inline\\s+comments?\\*\\*\\s*:?\\s*$", "").trim();

        // Clean up extra newlines
        result = result.replaceAll("\\n{3,}", "\n\n").trim();


        return result;
    }


    private String removeInlineCommentsJsonArray(String content) {
        if (content == null || content.isEmpty()) {
            return content;
        }

        StringBuilder sb = new StringBuilder(content);
        int removalCount = 0;

        int startIdx = 0;
        while ((startIdx = findJsonArrayStartForRemoval(sb.toString(), startIdx)) != -1) {
            int endIdx = findMatchingBracketWithStringHandling(sb.toString(), startIdx);

            if (endIdx != -1) {
                String jsonCandidate = sb.substring(startIdx, endIdx + 1);
                if (looksLikeInlineCommentsArray(jsonCandidate)) {
                    sb.delete(startIdx, endIdx + 1);
                    removalCount++;
                    continue;
                }
            } else {
                // Handle truncated JSON
                String remaining = sb.substring(startIdx);
                if (looksLikeInlineCommentsArray(remaining)) {
                    sb.delete(startIdx, sb.length());
                    removalCount++;
                    break;
                }
            }

            startIdx++;
        }

        if (removalCount > 0) {
            log.debug("Removed {} JSON array(s) from feedback", removalCount);
        }

        return sb.toString();
    }

    private int findJsonArrayStartForRemoval(String content, int fromIndex) {
        int idx = content.indexOf('[', fromIndex);

        while (idx != -1) {
            String afterBracket = content.substring(idx);
            if (containsPathMarker(afterBracket) &&
                containsLineMarker(afterBracket) &&
                containsCommentMarker(afterBracket)) {

                String trimmed = afterBracket.trim();
                if (trimmed.startsWith("[") && trimmed.indexOf('{') < trimmed.indexOf("\"path\"")) {
                    return idx;
                }
            }

            idx = content.indexOf('[', idx + 1);
        }

        return -1;
    }

    private boolean looksLikeInlineCommentsArray(String json) {
        return containsPathMarker(json)
            && containsLineMarker(json)
            && containsCommentMarker(json);
    }

    private String firstText(JsonNode node, String... keys) {
        for (String key : keys) {
            JsonNode value = node.get(key);
            if (value != null && value.isTextual()) {
                String text = value.asText(null);
                if (text != null && !text.isBlank()) {
                    return text;
                }
            }
        }
        return null;
    }

    private int firstInt(JsonNode node, String... keys) {
        for (String key : keys) {
            JsonNode value = node.get(key);
            if (value == null || value.isNull()) {
                continue;
            }
            if (value.canConvertToInt()) {
                int intValue = value.asInt(-1);
                if (intValue >= 1) {
                    return intValue;
                }
            }
            if (value.isTextual()) {
                try {
                    int parsed = Integer.parseInt(value.asText().trim());
                    if (parsed >= 1) {
                        return parsed;
                    }
                } catch (NumberFormatException ignored) {
                    // Ignore and continue with next key
                }
            }
        }
        return -1;
    }

    private boolean containsPathMarker(String text) {
        return text != null && (text.contains("\"path\"")
                || text.contains("\"filePath\"")
                || text.contains("\"file\"")
                || text.contains("\"filename\""));
    }

    private boolean containsLineMarker(String text) {
        return text != null && (text.contains("\"lineNumber\"")
                || text.contains("\"line\"")
                || text.contains("\"startLine\"")
                || text.contains("\"start_line\"")
                || text.contains("\"start\""));
    }

    private boolean containsCommentMarker(String text) {
        return text != null && (text.contains("\"comment\"")
                || text.contains("\"body\"")
                || text.contains("\"message\"")
                || text.contains("\"text\""));
    }

    private List<InlineComment> validateInlineComments(List<InlineComment> comments, List<FileData> files) {
        if (comments.isEmpty()) {
            return List.of();
        }

        // Build file map with normalized paths
        Map<String, FileData> fileMap = new HashMap<>();
        for (FileData f : files) {
            if (f.getPath() == null || f.getContent() == null) continue;

            String path = normalizePath(f.getPath());
            fileMap.put(path, f);

            // Add without common prefixes for flexible matching
            if (path.startsWith("back-end/")) fileMap.putIfAbsent(path.substring(9), f);
            if (path.startsWith("front-end/")) fileMap.putIfAbsent(path.substring(10), f);
        }

        List<InlineComment> valid = new ArrayList<>();

        for (InlineComment c : comments) {
            String normPath = normalizePath(c.path());

            // Try to find file with various path formats
            FileData file = fileMap.get(normPath);
            if (file == null && normPath.startsWith("back-end/")) {
                file = fileMap.get(normPath.substring(9));
            }
            if (file == null && normPath.startsWith("front-end/")) {
                file = fileMap.get(normPath.substring(10));
            }

            if (file == null) {
                log.debug("Skipped comment - file not found: {}", normPath);
                continue;
            }

            String[] lines = file.getContent().split("\n", -1);
            int targetLine = c.lineNumber();

            // Validate line bounds
            if (targetLine < 1 || targetLine > lines.length) {
                log.debug("Skipped comment - line {} out of bounds for {}", targetLine, normPath);
                continue;
            }

            // Adjust to commentable line if needed
            if (file.hasDiffMapping() && !file.isLineCommentable(targetLine)) {
                int nearest = file.findNearestCommentableLine(targetLine, 5);
                if (nearest == -1) {
                    log.debug("Skipped comment - line {} not commentable for {}", targetLine, normPath);
                    continue;
                }
                targetLine = nearest;
            }

            // Skip empty lines
            if (lines[targetLine - 1].trim().isEmpty()) {
                int adjusted = findNonEmptyLine(lines, targetLine, file);
                if (adjusted == -1) continue;
                targetLine = adjusted;
            }

            String cleanedComment = cleanInlineComment(c.comment());
            if (cleanedComment == null) {
                log.debug("Skipped comment - comment was too generic or invalid after cleanup");
                continue;
            }

            valid.add(new InlineComment(c.path(), targetLine, cleanedComment));
        }

        log.info("Validated {}/{} inline comments", valid.size(), comments.size());
        return valid;
    }

    private List<InlineComment> deduplicateInlineComments(List<InlineComment> comments) {
        if (comments.isEmpty()) {
            return List.of();
        }

        Map<String, InlineComment> deduplicated = new LinkedHashMap<>();
        Set<String> nearbyCommentFingerprints = new HashSet<>();

        for (InlineComment comment : comments) {
            String pathKey = normalizePath(comment.path());
            String normalizedComment = normalizeCommentText(comment.comment());
            String exactKey = pathKey + "|" + comment.lineNumber() + "|" + normalizedComment;

            if (deduplicated.containsKey(exactKey)) {
                continue;
            }

            String nearbyKey = pathKey + "|" + normalizedComment;
            boolean seenNearbyEquivalent = false;
            for (int offset = -1; offset <= 1; offset++) {
                String candidate = nearbyKey + "|" + (comment.lineNumber() + offset);
                if (nearbyCommentFingerprints.contains(candidate)) {
                    seenNearbyEquivalent = true;
                    break;
                }
            }

            if (seenNearbyEquivalent) {
                continue;
            }

            deduplicated.put(exactKey, comment);
            nearbyCommentFingerprints.add(nearbyKey + "|" + comment.lineNumber());
        }

        return new ArrayList<>(deduplicated.values());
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

    private String cleanInlineComment(String comment) {
        if (comment == null) {
            return null;
        }

        String cleaned = comment.trim().replaceAll("\\s+", " ");
        if (cleaned.isBlank()) {
            return null;
        }

        if (!cleaned.endsWith(".") && !cleaned.endsWith(")") && !cleaned.endsWith("!")) {
            cleaned = cleaned + ".";
        }

        String normalized = normalizeCommentText(cleaned);
        if (normalized.length() < 18) {
            return null;
        }

        List<String> bannedGenericPhrases = List.of(
                "consider improving this",
                "this could be better",
                "please review this",
                "possible issue here",
                "consider refactoring",
                "needs improvement"
        );

        for (String phrase : bannedGenericPhrases) {
            if (normalized.contains(phrase)) {
                return null;
            }
        }

        return cleaned;
    }

    private String normalizeCommentText(String comment) {
        return comment.toLowerCase(Locale.ROOT)
                .replaceAll("\\([^)]*\\)", "")
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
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
