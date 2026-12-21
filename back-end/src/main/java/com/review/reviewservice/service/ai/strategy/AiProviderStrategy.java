package com.review.reviewservice.service.ai.strategy;

import com.review.reviewservice.dto.ai.MessageDto;
import java.util.List;

public interface AiProviderStrategy {
    String callChat(String username, String model, String systemPrompt, List<MessageDto> history);
    String callReview(String username, String model, String systemPrompt, List<String> fileContents);
    String extractContentFromResponse(String rawJson);
}

