package com.review.reviewservice.service.ai;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

public final class AnthropicResponseParser {

    private AnthropicResponseParser() {
        throw new UnsupportedOperationException("Utility class");
    }

    public static String extractText(JsonNode root) {
        if ("refusal".equals(root.path("stop_reason").asText())) {
            String explanation = root.path("stop_details").path("explanation").asText("");
            return explanation.isBlank()
                    ? "Anthropic declined this request."
                    : "Anthropic declined this request: " + explanation;
        }

        JsonNode content = root.path("content");
        if (!content.isArray()) {
            return "";
        }

        List<String> textBlocks = new ArrayList<>();
        for (JsonNode block : content) {
            if ("text".equals(block.path("type").asText()) && block.hasNonNull("text")) {
                String text = block.path("text").asText("");
                if (!text.isBlank()) {
                    textBlocks.add(text);
                }
            }
        }

        return String.join("\n", textBlocks);
    }
}
