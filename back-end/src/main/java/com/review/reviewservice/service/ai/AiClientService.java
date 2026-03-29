package com.review.reviewservice.service.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.config.AiProperties;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.model.entity.UserApiKey.AiProvider;
import com.review.reviewservice.service.UserApiKeyService;
import com.review.reviewservice.service.ai.strategy.AiProviderStrategy;
import com.review.reviewservice.service.ai.strategy.AnthropicStrategy;
import com.review.reviewservice.service.ai.strategy.ChatGptStrategy;
import com.review.reviewservice.service.ai.strategy.GeminiStrategy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class AiClientService {
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final AiProperties properties;
    private final UserApiKeyService userApiKeyService;

    private final Map<String, AiProviderStrategy> strategyCache = new HashMap<>();

    public String callChat(String username, String aiName, String model, String systemPrompt, List<MessageDto> history) {
        AiProviderStrategy strategy = getStrategy(username, aiName);
        String rawResponse = strategy.callChat(username, model, systemPrompt, history);
        return strategy.extractContentFromResponse(rawResponse);
    }

    public String callReview(String username, String aiName, String model, String systemPrompt, List<String> fileContents) {
        AiProviderStrategy strategy = getStrategy(username, aiName);
        return strategy.callReview(username, model, systemPrompt, fileContents);
    }

    private AiProviderStrategy getStrategy(String username, String aiName) {
        String key = aiName.toLowerCase() + ":" + username;
        if (strategyCache.containsKey(key)) {
            return strategyCache.get(key);
        }
        AiProvider providerEnum = mapToProviderEnum(aiName);
        String apiUrl = selectProvider(aiName).getApiUrl();
        String apiKey = userApiKeyService.getApiKeyByUsernameOptional(username, providerEnum)
                .orElseThrow(() -> new CodeReviewServiceException(
                        "No API key configured for " + aiName + ". Please add your API key in settings or use another provider."
                ));
        AiProviderStrategy strategy;
        switch (providerEnum) {
            case CHATGPT -> strategy = new ChatGptStrategy(restTemplate, objectMapper, apiUrl, apiKey);
            case ANTHROPIC -> strategy = new AnthropicStrategy(restTemplate, objectMapper, apiUrl, apiKey);
            case GEMINI -> strategy = new GeminiStrategy(restTemplate, objectMapper, apiUrl, apiKey);
            default -> throw new CodeReviewServiceException("Unknown AI provider: " + aiName);
        }
        strategyCache.put(key, strategy);
        return strategy;
    }

    private AiProperties.Provider selectProvider(String aiName) {
        if (aiName == null) throw new IllegalArgumentException("AI name required");
        return switch (aiName.toLowerCase()) {
            case StringConstants.CHATGPT -> properties.getChatgpt();
            case StringConstants.ANTHROPIC -> properties.getAnthropic();
            case StringConstants.GEMINI -> properties.getGemini();
            default -> throw new CodeReviewServiceException("Unknown AI: " + aiName);
        };
    }

    private AiProvider mapToProviderEnum(String aiName) {
        return switch (aiName.toLowerCase()) {
            case StringConstants.CHATGPT -> AiProvider.CHATGPT;
            case StringConstants.ANTHROPIC -> AiProvider.ANTHROPIC;
            case StringConstants.GEMINI -> AiProvider.GEMINI;
            default -> throw new CodeReviewServiceException("Unknown AI: " + aiName);
        };
    }
}