package com.review.reviewservice.service.review;

import com.review.reviewservice.constants.PriceConstants;
import com.review.reviewservice.constants.PromptConstants;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackDto;
import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.dto.FeedbackType;
import com.review.reviewservice.dto.RepoAnalysisContext;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.mapper.FeedbackMapper;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.service.AiClientService;
import com.review.reviewservice.service.AiPromptService;
import com.review.reviewservice.service.RepositoryService;
import com.review.reviewservice.service.bitbucket.BitbucketService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProjectAnalysisService {

    private final BitbucketService bitbucketService;
    private final AiClientService aiClientService;
    private final RepositoryService repositoryService;
    private final FeedbackRepository feedbackRepository;
    private final FeedbackMapper feedbackMapper;
    private final AiPromptService promptService;
    private final ReviewResponseService reviewResponseService;
    private final SimpMessagingTemplate messagingTemplate;

    /**
     *  full project analysis for a repository.
     */
    @Transactional
    public void analyzeProjectAsync(Long repoId, String branch, String username) {
        RepoAnalysisContext context = prepareAnalysisContext(repoId, username);
        CompletableFuture.runAsync(() -> {
            try {
                executeAnalysis(context, branch, username);
            } catch (Exception e) {
                log.error("Async project analysis failed for repo {}: {}", repoId, e.getMessage(), e);
                updateFeedbackAsFailed(context.feedbackId(), "Analysis failed: " + e.getMessage());
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", context.feedbackId()
                ));
            }
        });
    }

    private RepoAnalysisContext prepareAnalysisContext(Long repoId, String username) {
        RepositoryEntity repository = repositoryService.getRepositoryEntityById(repoId, username);
        String repoFullName = repository.getFullName();
        String aiType = StringConstants.DEFAULT_REPOSITORY_AI_NAME;
        String modelName = StringConstants.DEFAULT_REPOSITORY_AI_MODEL;

        if (repository.getAiModel() != null) {
            aiType = repository.getAiModel().getAi();
            modelName = repository.getAiModel().getModel();
        }

        Feedback feedback = new Feedback();
        feedback.setRepository(repository);
        feedback.setRepoFullName(repoFullName);
        feedback.setComment("Analysis in progress...");
        feedback.setModel(aiType + "/" + modelName);
        feedback.setReviewedByUsername(username);
        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedback.setFeedbackType(FeedbackType.PROJECT_ANALYSIS);
        feedback.setRate(0);
        feedback = feedbackRepository.save(feedback);

        sendWsUpdate(username, Map.of(
                StringConstants.STAGE_KEY, "Starting project analysis",
                "repoFullName", repoFullName,
                "feedbackId", feedback.getId()
        ));

        return new RepoAnalysisContext(repoId, repoFullName, aiType, modelName, feedback.getId());
    }

    private void executeAnalysis(RepoAnalysisContext context, String branch, String username) {
        try {
            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Fetching repository files",
                    "feedbackId", context.feedbackId()
            ));

            List<FileData> files = bitbucketService.getAllRepositoryFiles(context.repoFullName(), branch, username);

            if (files.isEmpty()) {
                updateFeedbackAsFailed(context.feedbackId(), "No code files found in repository");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "No files found",
                        "error", "No code files found in repository",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            log.info("Found {} files for project analysis in {}", files.size(), context.repoFullName());

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "AI analyzing project",
                    "filesCount", files.size(),
                    "aiModel", context.aiType() + " / " + context.modelName(),
                    "feedbackId", context.feedbackId()
            ));

            String systemPrompt = getProjectAnalysisPrompt();
            List<String> fileMessages = files.stream()
                    .map(f -> "File: " + f.getPath() + "\n<file>\n" + f.getContent() + "\n</file>")
                    .collect(Collectors.toList());

            String rawResponse = aiClientService.callReview(username, context.aiType(), context.modelName(), systemPrompt, fileMessages);

            int[] usage = reviewResponseService.extractUsage(rawResponse, context.aiType());
            int inputTokens = usage[0];
            int outputTokens = usage[1];

            if (inputTokens == 0) {
                inputTokens = estimateInputTokens(systemPrompt, files);
            }

            BigDecimal cost = BigDecimal.valueOf(
                    PriceConstants.calculateCost(context.aiType(), context.modelName(), inputTokens, outputTokens)
            );

            com.review.reviewservice.dto.bitbucket.ReviewResult reviewResult = reviewResponseService.process(rawResponse, context.aiType(), cost, inputTokens, outputTokens, files);

            String analysisContent = reviewResult.getGeneralFeedback();
            int rate = extractRateFromContent(analysisContent);

            updateFeedbackAsCompleted(context.feedbackId(), analysisContent, rate, cost);

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Analysis complete",
                    "status", "Done",
                    "feedbackId", context.feedbackId(),
                    "rate", rate
            ));

        } catch (Exception e) {
            log.error("Project analysis failed for {}: {}", context.repoFullName(), e.getMessage(), e);
            updateFeedbackAsFailed(context.feedbackId(), "Analysis failed: " + e.getMessage());
            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Error",
                    "error", e.getMessage(),
                    "feedbackId", context.feedbackId()
            ));
        }
    }

    @Transactional
    public FeedbackDto analyzeProject(Long repoId, String branch, String username) {
        RepoAnalysisContext context = prepareAnalysisContext(repoId, username);
        try {
            List<FileData> files = bitbucketService.getAllRepositoryFiles(context.repoFullName(), branch, username);

            if (files.isEmpty()) {
                updateFeedbackAsFailed(context.feedbackId(), "No code files found in repository");
                return null;
            }

            log.info("Found {} files for project analysis in {}", files.size(), context.repoFullName());

            String systemPrompt = getProjectAnalysisPrompt();
            List<String> fileMessages = files.stream()
                    .map(f -> "File: " + f.getPath() + "\n<file>\n" + f.getContent() + "\n</file>")
                    .collect(Collectors.toList());

            String rawResponse = aiClientService.callReview(username, context.aiType(), context.modelName(), systemPrompt, fileMessages);

            int[] usage = reviewResponseService.extractUsage(rawResponse, context.aiType());
            int inputTokens = usage[0];
            int outputTokens = usage[1];

            if (inputTokens == 0) {
                inputTokens = estimateInputTokens(systemPrompt, files);
            }

            BigDecimal cost = BigDecimal.valueOf(
                    PriceConstants.calculateCost(context.aiType(), context.modelName(), inputTokens, outputTokens)
            );

            com.review.reviewservice.dto.bitbucket.ReviewResult reviewResult = reviewResponseService.process(rawResponse, context.aiType(), cost, inputTokens, outputTokens, files);

            String analysisContent = reviewResult.getGeneralFeedback();
            int rate = extractRateFromContent(analysisContent);

            Feedback feedback = feedbackRepository.findById(context.feedbackId())
                    .orElseThrow(() -> new RuntimeException("Feedback not found: " + context.feedbackId()));

            feedback.setComment(analysisContent);
            feedback.setRate(rate);
            feedback.setCost(cost);
            feedback.setStatus(FeedbackStatus.COMPLETED);
            feedbackRepository.save(feedback);

            log.info("Project analysis completed for {} - Score: {}, Cost: ${}", context.repoFullName(), rate, cost);

            return feedbackMapper.toDto(feedback);

        } catch (Exception e) {
            log.error("Project analysis failed for {}: {}", context.repoFullName(), e.getMessage(), e);
            updateFeedbackAsFailed(context.feedbackId(), "Analysis failed: " + e.getMessage());
            throw new RuntimeException("Project analysis failed", e);
        }
    }

    private String getProjectAnalysisPrompt() {
        return promptService.getPromptTemplate(
                "project_analysis_prompt",
                PromptConstants.DEFAULT_PROJECT_ANALYSIS_PROMPT
        );
    }

    private int estimateInputTokens(String systemPrompt, List<FileData> files) {
        int promptTokens = systemPrompt.length() / 4;
        int fileTokens = files.stream()
                .mapToInt(f -> (f.getPath().length() + f.getContent().length()) / 4)
                .sum();
        return promptTokens + fileTokens;
    }

    private int extractRateFromContent(String content) {
        if (content == null || content.isBlank()) {
            return 0;
        }

        try {
            java.util.regex.Pattern pattern = java.util.regex.Pattern.compile(
                    "Score:\\s*(\\d{1,3})",
                    java.util.regex.Pattern.CASE_INSENSITIVE);
            java.util.regex.Matcher matcher = pattern.matcher(content);

            if (matcher.find()) {
                int score = Integer.parseInt(matcher.group(1));
                return Math.min(100, Math.max(0, score));
            }
        } catch (Exception e) {
            log.warn("Could not extract rate from content: {}", e.getMessage());
        }

        return 0;
    }

    public void updateFeedbackAsCompleted(Long feedbackId, String comment, int rate, BigDecimal cost) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        feedback.setComment(comment);
        feedback.setRate(rate);
        feedback.setCost(cost);
        feedback.setStatus(FeedbackStatus.COMPLETED);
        feedbackRepository.save(feedback);
    }

    public void updateFeedbackAsFailed(Long feedbackId, String errorMessage) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        feedback.setComment(errorMessage);
        feedback.setStatus(FeedbackStatus.FAILED);
        feedbackRepository.save(feedback);
    }

    private void sendWsUpdate(String username, Map<String, Object> payload) {
        try {
            messagingTemplate.convertAndSend("/topic/feedback/" + username, payload);
        } catch (Exception e) {
            log.warn("Failed to send WebSocket update: {}", e.getMessage());
        }
    }
}