package com.review.reviewservice.service;

import com.review.reviewservice.constants.PriceConstants;
import com.review.reviewservice.constants.PromptConstants;

import com.review.reviewservice.dto.FileData;
import com.review.reviewservice.dto.MessageDto;
import com.review.reviewservice.service.review.AiClient;
import com.review.reviewservice.service.review.ReviewResponseService;
import com.review.reviewservice.service.review.ReviewResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class CodeReviewService {

    private final AiClient aiClient;
    private final ReviewResponseService reviewResponseService;
    private final AiPromptService promptService;


    public String chat(String aiName, String model, List<MessageDto> history) {
        if (history == null || history.isEmpty()) {
            log.warn("No chat history provided");
            return "Error: No chat history provided";
        }

        String username = getCurrentUsername();

        String promptTemplate = promptService.getPromptTemplate(
                "chat_system_prompt",
                PromptConstants.DEFAULT_CHAT_PROMPT
        );

        String systemPrompt = String.format(promptTemplate, aiName, username);

        try {
            return aiClient.callChat(aiName, model, systemPrompt, history);
        } catch (Exception e) {
            log.error("Chat error with {}: {}", aiName, e.getMessage(), e);
            return "Error during " + aiName + " chat: " + e.getMessage();
        }
    }


    public ReviewResult reviewFiles(List<FileData> files, String aiName, String model, List<String> aspects) {
        if (files == null || files.isEmpty()) {
            log.warn("No files provided for review");
            return ReviewResult.error("Error: No files provided for review");
        }

        if (aspects == null || aspects.isEmpty()) {
            log.warn("No aspects provided for review");
            return ReviewResult.error("Error: No aspects provided for review");
        }

        try {
            String systemPrompt = buildReviewSystemPrompt(aspects);

            List<String> fileMessages = files.stream()
                    .filter(f -> f.getPath() != null && f.getContent() != null)
                    .map(f -> "File: " + f.getPath() + "\n```\n" + f.getContent() + "\n```")
                    .collect(Collectors.toList());

            String rawResponse = aiClient.callReview(aiName, model, systemPrompt, fileMessages);

            int[] usage = reviewResponseService.extractUsage(rawResponse, aiName);
            int inputTokens = usage[0];
            int outputTokens = usage[1];

            if (inputTokens == 0) {
                inputTokens = estimateInputTokens(systemPrompt, files);
            }

            BigDecimal cost = BigDecimal.valueOf(PriceConstants.calculateCost(aiName, model, inputTokens, outputTokens));

            return reviewResponseService.process(rawResponse, aiName, cost, inputTokens, outputTokens, files);

        } catch (Exception e) {
            log.error("Review error with {}: {}", aiName, e.getMessage(), e);
            return ReviewResult.error("Error during " + aiName + " review: " + e.getMessage());
        }
    }

    private String buildReviewSystemPrompt(List<String> aspects) {
        StringBuilder sb = new StringBuilder();

        String basePrompt = promptService.getPromptTemplate(
                "review_system_prompt",
                PromptConstants.DEFAULT_REVIEW_PROMPT
        );
        sb.append(basePrompt).append("\n\n");

        sb.append(promptService.getPromptTemplate(
                "review_aspects_prompt",
                PromptConstants.DEFAULT_REVIEW_ASPECTS_PROMPT
        )).append("\n\n");

        if (!aspects.isEmpty()) {
            for (int i = 0; i < aspects.size(); i++) {
                sb.append("#### ").append(i + 1).append(". ")
                        .append(aspects.get(i)).append("\n");
            }
            sb.append("\n");
        }

        String scoreSectionTemplate = promptService.getPromptTemplate(
                "review_score_prompt",
                PromptConstants.DEFAULT_RATE_PROMPT
        );

        String scoreSection = scoreSectionTemplate.replace(
                "{next_section_number}",
                String.valueOf(aspects.size() + 1)
        );
        sb.append(scoreSection).append("\n\n");

        sb.append(promptService.getPromptTemplate(
                "review_inline_comments_prompt",
                PromptConstants.DEFAULT_INLINE_COMMENTS_PROMPT
        ));

        return sb.toString();
    }

    private int estimateInputTokens(String systemPrompt, List<FileData> files) {
        int totalChars = systemPrompt.length();

        for (FileData file : files) {
            if (file.getPath() != null) {
                totalChars += file.getPath().length();
            }
            if (file.getContent() != null) {
                totalChars += file.getContent().length();
            }
            totalChars += 40; // simboluri  (File:, ```java\n, \n``` etc.)
        }

        return Math.max(1, totalChars / 4);
    }

    private String getCurrentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";
    }
}