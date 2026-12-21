package com.review.reviewservice.service.review;

import com.review.reviewservice.constants.PriceConstants;
import com.review.reviewservice.constants.PromptConstants;
import com.review.reviewservice.dto.ai.MessageDto;
import com.review.reviewservice.dto.bitbucket.FileData;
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
import java.util.ArrayList;
import java.util.LinkedHashSet;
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
            return aiClientService.callChat(username, aiName, model, systemPrompt, history);
        } catch (Exception e) {
            log.error("Chat error with {}: {}", aiName, e.getMessage(), e);
            if (e instanceof CodeReviewServiceException codeReviewException) {
                throw codeReviewException;
            }
            throw new CodeReviewServiceException("Error during " + aiName + " chat", e);
        }
    }

    public ReviewResult reviewFiles(String username, List<FileData> files, String aiName, String model,
                                    List<String> aspects, boolean includeInlineComments) {
        if (files == null || files.isEmpty()) {
            log.warn("No files provided for review");
            return ReviewResult.error("Error: No files provided for review");
        }

        if (aspects == null || aspects.isEmpty()) {
            log.warn("No aspects provided for review");
            return ReviewResult.error("Error: No aspects provided for review");
        }

        ReviewResult totals = new ReviewResult();
        List<String> availableFeedback = new ArrayList<>();
        String stage = "Preparing review";
        try {
            String systemPrompt = buildReviewSystemPrompt(aspects, includeInlineComments);
            List<List<FileData>> batches = partitionFiles(files, includeInlineComments);
            if (batches.isEmpty()) {
                return ReviewResult.error("No valid file content provided for review");
            }
            if (batches.size() > 1) {
                systemPrompt += "\nKeep the review concise: report only actionable findings, at most 2000 words.";
            }
            log.info("Starting code review for {} files with {} aspects in {} batches",
                    files.size(), aspects.size(), batches.size());
            List<String> feedback = new ArrayList<>();
            for (int i = 0; i < batches.size(); i++) {
                List<FileData> batch = batches.get(i);
                List<String> messages = batch.stream()
                        .map(file -> formatFileWithLineNumbers(file, includeInlineComments)).toList();
                stage = "Batch " + (i + 1) + "/" + batches.size();
                ReviewResult result = executeReview(username, aiName, model, systemPrompt, messages, batch, totals);
                if (result.isSuccess() || result.isIncomplete()) {
                    String report = "### " + stage + "\nFiles: "
                            + batch.stream().map(FileData::getPath).collect(Collectors.joining(", "))
                            + "\n\n" + withoutCost(result.getGeneralFeedback());
                    feedback.add(withoutCost(result.getGeneralFeedback()));
                    availableFeedback.add(report);
                    totals.getInlineComments().addAll(result.getInlineComments());
                }
                if (!result.isSuccess()) {
                    String error = result.isIncomplete()
                            ? "AI response reached the output token limit; this batch is only partially reviewed"
                            : result.getGeneralFeedback();
                    return finishAvailableReview(totals, availableFeedback, stage + ": " + error
                            + ". Later batches were not analyzed.");
                }
            }
            String synthesisPrompt = "You consolidate code review findings from batches of the same PR. "
                    + "Preserve actionable issues and their file paths, severity and evidence. Remove duplicates. "
                    + "Do not invent findings or claim to have inspected code absent from the input. "
                    + "Consider these aspects: " + String.join(", ", aspects)
                    + ". Return a concise general review, at most 2000 words, with one overall Score: <number> "
                    + "between 0 and 100. Do not output inline comment JSON or token/cost estimates.";
            stage = "Review consolidation";
            while (feedback.size() > 1) {
                List<String> reduced = new ArrayList<>();
                for (List<String> group : partitionFeedback(feedback)) {
                    if (group.size() == 1) {
                        reduced.add(group.get(0));
                        continue;
                    }
                    ReviewResult result = executeReview(username, aiName, model, synthesisPrompt,
                            group, List.of(), totals);
                    if (!result.isSuccess()) {
                        return finishAvailableReview(totals, availableFeedback, "Review consolidation failed: "
                                + (result.isIncomplete() ? "AI response reached the output token limit" : result.getGeneralFeedback()));
                    }
                    reduced.add(withoutCost(result.getGeneralFeedback()));
                }
                if (reduced.size() >= feedback.size()) {
                    return finishAvailableReview(totals, availableFeedback, "Review findings exceed the consolidation input limit");
                }
                feedback = reduced;
            }
            totals.setGeneralFeedback(feedback.get(0) + "\n\n### Estimated Cost\nTokens: %d , Total: $%.3f USD"
                    .formatted(totals.getTotalTokens(), totals.getCost()));
            totals.setInlineComments(new ArrayList<>(new LinkedHashSet<>(totals.getInlineComments())));
            log.info("Review completed: {} input tokens, {} output tokens, cost: ${}",
                    totals.getInputTokens(), totals.getOutputTokens(), totals.getCost());
            return totals;
        } catch (Exception e) {
            log.error("Review error with {}: {}", aiName, e.getMessage(), e);
            return finishAvailableReview(totals, availableFeedback, stage + " failed during " + aiName + " review: " + e.getMessage());
        }
    }

    private static final int MAX_BATCH_FILES = 12;
    private static final int MAX_BATCH_CHARS = 45_000;
    private static final int MAX_SYNTHESIS_CHARS = 100_000;

    private List<List<FileData>> partitionFiles(List<FileData> files, boolean includeInlineComments) {
        List<List<FileData>> batches = new ArrayList<>();
        List<FileData> batch = new ArrayList<>();
        int chars = 0;
        for (FileData file : files) {
            if (file.getPath() == null || file.getContent() == null) {
                continue;
            }
            int size = formatFileWithLineNumbers(file, includeInlineComments).length();
            if (!batch.isEmpty() && (batch.size() >= MAX_BATCH_FILES || chars + size > MAX_BATCH_CHARS)) {
                batches.add(batch);
                batch = new ArrayList<>();
                chars = 0;
            }
            batch.add(file);
            chars += size;
        }
        if (!batch.isEmpty()) {
            batches.add(batch);
        }
        return batches;
    }

    private List<List<String>> partitionFeedback(List<String> feedback) {
        List<List<String>> groups = new ArrayList<>();
        List<String> group = new ArrayList<>();
        int chars = 0;
        for (String text : feedback) {
            if (text.length() > MAX_SYNTHESIS_CHARS) {
                throw new CodeReviewServiceException("Review findings exceed the consolidation input limit");
            }
            if (!group.isEmpty() && (group.size() >= 4 || chars + text.length() > MAX_SYNTHESIS_CHARS)) {
                groups.add(group);
                group = new ArrayList<>();
                chars = 0;
            }
            group.add(text);
            chars += text.length();
        }
        if (!group.isEmpty()) {
            groups.add(group);
        }
        return groups;
    }

    private ReviewResult executeReview(String username, String aiName, String model, String prompt,
                                      List<String> messages, List<FileData> files, ReviewResult totals) {
        String rawResponse = aiClientService.callReview(username, aiName, model, prompt, messages);
        int[] usage = reviewResponseService.extractUsage(rawResponse, aiName);
        int inputTokens = usage[0] > 0 ? usage[0]
                : Math.max(1, (prompt.length() + messages.stream().mapToInt(String::length).sum()) / 4);
        BigDecimal cost = PriceConstants.calculateCost(aiName, model, inputTokens, usage[1]);
        totals.setInputTokens(totals.getInputTokens() + inputTokens);
        totals.setOutputTokens(totals.getOutputTokens() + usage[1]);
        totals.setCost(totals.getCost().add(cost));
        return reviewResponseService.process(rawResponse, aiName, cost, inputTokens, usage[1], files);
    }

    private ReviewResult finishAvailableReview(ReviewResult totals, List<String> feedback, String error) {
        if (feedback.isEmpty() && totals.getInlineComments().isEmpty()) {
            totals.setSuccess(false);
            totals.setGeneralFeedback(error);
            return totals;
        }
        totals.setSuccess(true);
        totals.setIncomplete(true);
        totals.setGeneralFeedback("## WARNING: Incomplete AI code review\n\n"
                + "Error: " + error + "\n\n"
                + "Only the available results are published below. Missing findings do not mean the remaining code is safe. "
                + "This feedback is saved as COMPLETED; automatic review retries will be skipped.\n\n"
                + String.join("\n\n---\n\n", feedback)
                + "\n\n### Estimated Cost\nTokens: %d , Total: $%.3f USD"
                        .formatted(totals.getTotalTokens(), totals.getCost()));
        totals.setInlineComments(new ArrayList<>(new LinkedHashSet<>(totals.getInlineComments())));
        log.warn("Publishing incomplete review: {}, {} inline comments, cost: ${}",
                error, totals.getInlineComments().size(), totals.getCost());
        return totals;
    }

    private String withoutCost(String feedback) {
        int costStart = feedback.lastIndexOf("\n\n### Estimated Cost\nTokens:");
        return costStart >= 0 ? feedback.substring(0, costStart) : feedback;
    }

    private String buildReviewSystemPrompt(List<String> aspects, boolean includeInlineSection) {
        String reviewTemplate = promptService.getPromptTemplate(
                "review_prompt",
                PromptConstants.DEFAULT_REVIEW_PROMPT
        );

        String inlineSection = includeInlineSection
                ? promptService.getPromptTemplate(
                        "review_inline_comments_prompt",
                        PromptConstants.DEFAULT_INLINE_COMMENTS_PROMPT
                )
                : "";

        return reviewTemplate
                .replace("{{ASPECTS}}", formatReviewAspects(aspects))
                .replace("{{NEXT_SECTION_NUMBER}}", String.valueOf(aspects.size() + 1))
                .replace("{{INLINE_COMMENTS_SECTION}}", inlineSection);
    }

    private String formatReviewAspects(List<String> aspects) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < aspects.size(); i++) {
            sb.append(i + 1)
                    .append(". ")
                    .append(aspects.get(i))
                    .append("\n");
        }
        return sb.toString().trim();
    }

    private String formatFileWithLineNumbers(FileData file, boolean includeLineNumbers) {
        String[] lines = file.getContent().split("\n", -1);

        if (includeLineNumbers && file.hasDiffMapping()) {
            return formatDiffLinesOnly(file, lines);
        }

        final int maxLines = 200;
        StringBuilder sb = new StringBuilder();
        sb.append("File: ").append(file.getPath()).append("\n```\n");

        int linesToShow = Math.min(lines.length, maxLines);
        for (int i = 0; i < linesToShow; i++) {
            if (includeLineNumbers) {
                sb.append(String.format("%4d | %s\n", i + 1, lines[i]));
            } else {
                sb.append(lines[i]).append("\n");
            }
        }

        if (lines.length > maxLines) {
            sb.append(String.format("... (%d more lines truncated)\n", lines.length - maxLines));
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

        final int maxDiffLines = 150;
        int count = 0;
        int lastShownLine = 0;

        for (int lineNum : linesToShow) {
            if (count >= maxDiffLines) {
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
