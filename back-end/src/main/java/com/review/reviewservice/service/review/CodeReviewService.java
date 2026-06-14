package com.review.reviewservice.service.review;

import com.review.reviewservice.constants.PriceConstants;
import com.review.reviewservice.constants.PromptConstants;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.dto.bitbucket.ReviewResult;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.service.ai.AiClientService;
import com.review.reviewservice.service.ai.AiPromptService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class CodeReviewService {

    private final AiClientService aiClientService;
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

        String systemPrompt = String.format(promptTemplate, username);
        try {
            return aiClientService.callChat(username,aiName, model, systemPrompt, history);
        } catch (Exception e) {
            log.error("Chat error with {}: {}", aiName, e.getMessage(), e);
            if (e instanceof CodeReviewServiceException codeReviewException) {
                throw codeReviewException;
            }
            throw new CodeReviewServiceException("Error during " + aiName + " chat", e);
        }
    }

    public ReviewResult reviewFiles(String username, List<FileData> files, String aiName, String model, List<String> aspects, boolean includeInlineComments) {
        if (files == null || files.isEmpty()) {
            log.warn("No files provided for review");
            return ReviewResult.error("Error: No files provided for review");
        }

        if (aspects == null || aspects.isEmpty()) {
            log.warn("No aspects provided for review");
            return ReviewResult.error("Error: No aspects provided for review");
        }
        try {
            String systemPrompt = buildReviewSystemPrompt(aspects, includeInlineComments);

            List<String> fileMessages = files.stream()
                    .filter(f -> f.getPath() != null && f.getContent() != null)
                    .map(f -> formatFileWithLineNumbers(f, includeInlineComments))
                    .collect(Collectors.toList());

            log.info("Starting code review for {} files with {} aspects", files.size(), aspects.size());

            String rawResponse = aiClientService.callReview(username,aiName, model, systemPrompt, fileMessages);

            int[] usage = reviewResponseService.extractUsage(rawResponse, aiName);
            int inputTokens = usage[0];
            int outputTokens = usage[1];

            if (inputTokens == 0) {
                inputTokens = estimateInputTokens(systemPrompt, files);
            }

            BigDecimal cost = PriceConstants.calculateCost(aiName, model, inputTokens, outputTokens);

            log.info("Review completed: {} input tokens, {} output tokens, cost: ${}",
                    inputTokens, outputTokens, cost);

            return reviewResponseService.process(rawResponse, aiName, cost, inputTokens, outputTokens, files);

        } catch (Exception e) {
            log.error("Review error with {}: {}", aiName, e.getMessage(), e);
            return ReviewResult.error("Error during " + aiName + " review: " + e.getMessage());
        }
    }


    private String buildReviewSystemPrompt(List<String> aspects, boolean includeInlineSection) {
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

        if (includeInlineSection) {
            sb.append(promptService.getPromptTemplate(
                    "review_inline_comments_prompt",
                    PromptConstants.DEFAULT_INLINE_COMMENTS_PROMPT
            ));
        }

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
            totalChars += 40;
        }

        return Math.max(1, totalChars / 4);
    }


    private String formatFileWithLineNumbers(FileData file, boolean includeLineNumbers) {
        String[] lines = file.getContent().split("\n", -1);

        if (includeLineNumbers && file.hasDiffMapping()) {
            return formatDiffLinesOnly(file, lines);
        }

        final int MAX_LINES = 200;
        StringBuilder sb = new StringBuilder();
        sb.append("File: ").append(file.getPath()).append("\n```\n");

        int linesToShow = Math.min(lines.length, MAX_LINES);
        for (int i = 0; i < linesToShow; i++) {
            if (includeLineNumbers) {
                sb.append(String.format("%4d | %s\n", i + 1, lines[i]));
            } else {
                sb.append(lines[i]).append("\n");
            }
        }

        if (lines.length > MAX_LINES) {
            sb.append(String.format("... (%d more lines truncated)\n", lines.length - MAX_LINES));
        }

        sb.append("```");
        return sb.toString();
    }

    private String formatDiffLinesOnly(FileData file, String[] lines) {
        StringBuilder sb = new StringBuilder();
        sb.append("File: ").append(file.getPath()).append("\n");
        sb.append("(Only changed lines shown - use * lines for inline comments)\n```\n");

        Set<Integer> commentableLines = file.getCommentableLines();

        Set<Integer> linesToShow = new java.util.TreeSet<>();
        for (int lineNum : commentableLines) {
            for (int i = Math.max(1, lineNum - 1); i <= Math.min(lines.length, lineNum + 1); i++) {
                linesToShow.add(i);
            }
        }

        // Limit total lines shown per file
        final int MAX_DIFF_LINES = 150;
        int count = 0;
        int lastShownLine = 0;

        for (int lineNum : linesToShow) {
            if (count >= MAX_DIFF_LINES) {
                sb.append("... (more changes truncated)\n");
                break;
            }

            if (lastShownLine > 0 && lineNum > lastShownLine + 1) {
                sb.append("     ...\n");
            }

            String prefix = commentableLines.contains(lineNum) ? "*" : " ";
            sb.append(String.format("%s%4d | %s\n", prefix, lineNum, lines[lineNum - 1]));
            lastShownLine = lineNum;
            count++;
        }

        sb.append("```");
        return sb.toString();
    }

    private String getCurrentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";
    }
}
