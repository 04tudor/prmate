package com.review.reviewservice.service.ai;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

public final class GeminiResponseParser {
    private GeminiResponseParser() { }

    public static String extractText(JsonNode root) {
        List<String> textBlocks = new ArrayList<>();
        for (JsonNode part : root.path("candidates").path(0).path("content").path("parts")) {
            String text = part.path("text").asText("");
            if (!part.path("thought").asBoolean(false) && !text.isBlank()) {
                textBlocks.add(text);
            }
        }
        return String.join("\n", textBlocks);
    }
}
