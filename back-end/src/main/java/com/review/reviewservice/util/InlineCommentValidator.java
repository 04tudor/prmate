package com.review.reviewservice.util;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.review.reviewservice.dto.InlineComment;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Service for validating and parsing inline comments from AI responses.
 * Ensures the format matches Bitbucket's requirements:
 * - path: non-empty string
 * - lineNumber: positive integer
 * - comment: non-empty string ending with " - (AI Name Model)"
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class InlineCommentValidator {

    private final ObjectMapper objectMapper;

    // Pattern to match the AI signature at the end of comments
    // e.g., " - (Claude Sonnet 4)", " - (GPT-4)", " - (Gemini 1.5 Pro)"
    private static final Pattern AI_SIGNATURE_PATTERN =
            Pattern.compile("\\s*-\\s*\\([^)]+\\)\\s*$");

    /**
     * Validates and extracts inline comments from AI response.
     *
     * @param aiResponse The full AI response text
     * @param aiName The AI provider name for logging
     * @return ValidationResult containing valid comments and validation messages
     */
    public ValidationResult validateAndExtract(String aiResponse, String aiName) {
        ValidationResult result = new ValidationResult();

        if (aiResponse == null || aiResponse.isBlank()) {
            result.addError("AI response is empty");
            return result;
        }

        String jsonBlock = extractJsonBlock(aiResponse);

        if (jsonBlock == null) {
            result.addWarning("No JSON block found in AI response");
            return result;
        }

        try {
            JsonNode parsed = objectMapper.readTree(jsonBlock);

            if (!parsed.isArray()) {
                result.addError("JSON is not an array. Expected format: [{\"path\":...,\"lineNumber\":...,\"comment\":...}]");
                return result;
            }

            ArrayNode array = (ArrayNode) parsed;
            validateJsonArray(array, result, aiName);

        } catch (Exception e) {
            result.addError("Failed to parse JSON: " + e.getMessage());
            log.error("JSON parsing failed for {}: {}", aiName, e.getMessage(), e);
        }

        return result;
    }

    /**
     * Extracts JSON block from markdown code fence or plain JSON.
     */
    private String extractJsonBlock(String response) {
        // Try to find JSON in markdown code fence
        Pattern fencePattern = Pattern.compile("```json\\s*([\\s\\S]*?)\\s*```", Pattern.DOTALL);
        Matcher fenceMatcher = fencePattern.matcher(response);

        if (fenceMatcher.find()) {
            return fenceMatcher.group(1).trim();
        }

        // Try to find JSON array directly (fallback)
        Pattern arrayPattern = Pattern.compile("\\[\\s*\\{[\\s\\S]*?\\}\\s*\\]", Pattern.DOTALL);
        Matcher arrayMatcher = arrayPattern.matcher(response);

        if (arrayMatcher.find()) {
            return arrayMatcher.group(0).trim();
        }

        return null;
    }

    /**
     * Validates each element in the JSON array.
     */
    private void validateJsonArray(ArrayNode array, ValidationResult result, String aiName) {
        if (array.isEmpty()) {
            result.addWarning("JSON array is empty - no inline comments provided");
            return;
        }

        for (int i = 0; i < array.size(); i++) {
            JsonNode node = array.get(i);
            validateSingleComment(node, i, result, aiName);
        }

        log.info("Validation complete for {}: {} valid, {} invalid, {} warnings",
                aiName, result.getValidComments().size(), result.getInvalidCount(), result.getWarnings().size());
    }

    /**
     * Validates a single comment object.
     */
    private void validateSingleComment(JsonNode node, int index, ValidationResult result, String aiName) {
        if (!node.isObject()) {
            result.addError("Element at index " + index + " is not an object");
            return;
        }

        // Extract fields
        String path = extractField(node, "path");
        Integer lineNumber = extractLineNumber(node);
        String comment = extractField(node, "comment");

        List<String> errors = new ArrayList<>();

        // Validate path
        if (path == null || path.isBlank()) {
            errors.add("Missing or empty 'path' field");
        }

        // Validate lineNumber
        if (lineNumber == null) {
            errors.add("Missing or invalid 'lineNumber' field");
        } else if (lineNumber < 1) {
            errors.add("lineNumber must be >= 1 (got: " + lineNumber + ")");
        }

        // Validate comment
        if (comment == null || comment.isBlank()) {
            errors.add("Missing or empty 'comment' field");
        } else {
            // Check for AI signature
            if (!AI_SIGNATURE_PATTERN.matcher(comment).find()) {
                errors.add("Comment missing AI signature (should end with ' - (AI Name Model)')");
            }

            // Check length (Bitbucket may have limits)
            if (comment.length() > 1000) {
                result.addWarning("Comment at index " + index + " is very long (" + comment.length() + " chars)");
            }

            // Check for multi-sentence (should be single sentence)
            if (countSentences(comment) > 1) {
                result.addWarning("Comment at index " + index + " contains multiple sentences (should be one)");
            }
        }

        // If valid, add to result
        if (errors.isEmpty()) {
            result.addValidComment(new InlineComment(path, lineNumber, comment));
        } else {
            result.addInvalidComment(index, path, lineNumber, comment, errors);
        }
    }

    private String extractField(JsonNode node, String fieldName) {
        JsonNode field = node.path(fieldName);
        if (field.isMissingNode() || field.isNull()) {
            return null;
        }
        String value = field.asText();
        return value.isBlank() ? null : value.trim();
    }

    private Integer extractLineNumber(JsonNode node) {
        JsonNode field = node.path("lineNumber");
        if (field.isMissingNode() || field.isNull() || !field.isNumber()) {
            return null;
        }
        return field.asInt();
    }

    private int countSentences(String text) {
        if (text == null || text.isBlank()) return 0;
        // Simple sentence count (counts periods, question marks, exclamation marks)
        return text.split("[.!?]+").length;
    }

    /**
     * Result of validation containing valid comments and error/warning messages.
     */
    public static class ValidationResult {
        private final List<InlineComment> validComments = new ArrayList<>();
        private final List<String> errors = new ArrayList<>();
        private final List<String> warnings = new ArrayList<>();
        private final List<InvalidComment> invalidComments = new ArrayList<>();
        private int invalidCount = 0;

        public void addValidComment(InlineComment comment) {
            validComments.add(comment);
        }

        public void addError(String error) {
            errors.add(error);
        }

        public void addWarning(String warning) {
            warnings.add(warning);
        }

        public void addInvalidComment(int index, String path, Integer lineNumber, String comment, List<String> errors) {
            invalidComments.add(new InvalidComment(index, path, lineNumber, comment, errors));
            invalidCount++;
        }

        public List<InlineComment> getValidComments() {
            return validComments;
        }

        public List<String> getErrors() {
            return errors;
        }

        public List<String> getWarnings() {
            return warnings;
        }

        public List<InvalidComment> getInvalidComments() {
            return invalidComments;
        }

        public int getInvalidCount() {
            return invalidCount;
        }

        public boolean hasErrors() {
            return !errors.isEmpty();
        }

        public boolean hasWarnings() {
            return !warnings.isEmpty();
        }

        public boolean isValid() {
            return !hasErrors() && !validComments.isEmpty();
        }

        /**
         * Generates a summary report of validation results.
         */
        public String getSummaryReport() {
            StringBuilder sb = new StringBuilder();
            sb.append("### Inline Comment Validation Summary\n\n");
            sb.append("- ✅ Valid comments: ").append(validComments.size()).append("\n");
            sb.append("- ❌ Invalid comments: ").append(invalidCount).append("\n");

            if (hasErrors()) {
                sb.append("- ⚠️ Errors: ").append(errors.size()).append("\n\n");
                sb.append("**Errors:**\n");
                for (String error : errors) {
                    sb.append("- ").append(error).append("\n");
                }
            }

            if (hasWarnings()) {
                sb.append("\n**Warnings:**\n");
                for (String warning : warnings) {
                    sb.append("- ").append(warning).append("\n");
                }
            }

            if (!invalidComments.isEmpty()) {
                sb.append("\n**Invalid Comments:**\n");
                for (InvalidComment invalid : invalidComments) {
                    sb.append("- Index ").append(invalid.index)
                            .append(" (").append(invalid.path != null ? invalid.path : "no path")
                            .append(":").append(invalid.lineNumber != null ? invalid.lineNumber : "?")
                            .append("): ").append(String.join(", ", invalid.errors)).append("\n");
                }
            }

            return sb.toString();
        }
    }

    /**
     * Represents an invalid comment with its validation errors.
     */
    public static class InvalidComment {
        private final int index;
        private final String path;
        private final Integer lineNumber;
        private final String comment;
        private final List<String> errors;

        public InvalidComment(int index, String path, Integer lineNumber, String comment, List<String> errors) {
            this.index = index;
            this.path = path;
            this.lineNumber = lineNumber;
            this.comment = comment;
            this.errors = errors;
        }

        public int getIndex() { return index; }
        public String getPath() { return path; }
        public Integer getLineNumber() { return lineNumber; }
        public String getComment() { return comment; }
        public List<String> getErrors() { return errors; }
    }
}