package com.review.reviewservice.service.review;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.constants.PriceConstants;
import com.review.reviewservice.constants.PromptConstants;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.FeedbackStatus;
import com.review.reviewservice.dto.FeedbackType;
import com.review.reviewservice.dto.ProjectAuditData;
import com.review.reviewservice.dto.RepoAnalysisContext;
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
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProjectAuditService {

    private final BitbucketService bitbucketService;
    private final AiClientService aiClientService;
    private final RepositoryService repositoryService;
    private final FeedbackRepository feedbackRepository;
    private final FeedbackMapper feedbackMapper;
    private final AiPromptService promptService;
    private final ReviewResponseService reviewResponseService;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    /**
     * analysis of the project structure, architecture, and quality.
     */
    @Transactional
    public void auditProjectAsync(Long repoId, String branch, String username) {
        RepoAnalysisContext context = prepareAuditContext(repoId, username);
        CompletableFuture.runAsync(() -> {
            try {
                executeAudit(context, branch, username);
            } catch (Exception e) {
                log.error("Async project audit failed for repo {}: {}", repoId, e.getMessage(), e);
                updateFeedbackAsFailed(context.feedbackId(), "Audit failed: " + e.getMessage());
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", context.feedbackId()
                ));
            }
        });
    }

    private RepoAnalysisContext prepareAuditContext(Long repoId, String username) {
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
        feedback.setComment("Audit in progress...");
        feedback.setModel(aiType + "/" + modelName);
        feedback.setReviewedByUsername(username);
        feedback.setStatus(FeedbackStatus.PROCESSING);
        feedback.setFeedbackType(FeedbackType.PROJECT_AUDIT);
        feedback.setRate(0);
        feedback = feedbackRepository.save(feedback);

        sendWsUpdate(username, Map.of(
                StringConstants.STAGE_KEY, "Starting project audit",
                "repoFullName", repoFullName,
                "feedbackId", feedback.getId()
        ));

        return new RepoAnalysisContext(repoId, repoFullName, aiType, modelName, feedback.getId());
    }

    private void executeAudit(RepoAnalysisContext context, String branch, String username) {
        try {
            String targetBranch = (branch == null || branch.isBlank()) ? null : branch.trim();

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Collecting project structure",
                    "branch", targetBranch != null ? targetBranch : "default",
                    "feedbackId", context.feedbackId()
            ));

            ProjectAuditData auditData = bitbucketService.collectProjectAuditData(
                    context.repoFullName(), targetBranch, username
            );

            if (auditData == null) {
                updateFeedbackAsFailed(context.feedbackId(), "Could not collect project audit data");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Failed",
                        "error", "Could not collect project audit data",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            log.info("Collected audit data for {} (branch: {}): {} files, {} directories",
                    context.repoFullName(),
                    targetBranch != null ? targetBranch : "default",
                    auditData.getMetrics().getTotalFiles(),
                    auditData.getMetrics().getTotalDirectories());

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Analyzing architecture",
                    "totalFiles", auditData.getMetrics().getTotalFiles(),
                    "totalDirs", auditData.getMetrics().getTotalDirectories(),
                    "aiModel", context.aiType() + " / " + context.modelName(),
                    "feedbackId", context.feedbackId()
            ));

            String systemPrompt = getProjectAuditPrompt();
            String auditContent = buildAuditPromptContent(auditData);

            log.info("Calling AI for audit with prompt length: {}, content length: {}",
                    systemPrompt.length(), auditContent.length());

            String rawResponse = aiClientService.callReview(
                    username,
                    context.aiType(),
                    context.modelName(),
                    systemPrompt,
                    List.of(auditContent)
            );

            log.info("Received AI response, length: {}", rawResponse != null ? rawResponse.length() : 0);

            if (rawResponse == null || rawResponse.isBlank()) {
                updateFeedbackAsFailed(context.feedbackId(), "AI returned empty response");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Failed",
                        "error", "AI returned empty response",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            int[] usage = reviewResponseService.extractUsage(rawResponse, context.aiType());
            int inputTokens = usage[0];
            int outputTokens = usage[1];

            if (inputTokens == 0) {
                inputTokens = estimateInputTokens(systemPrompt, auditContent);
            }

            BigDecimal cost = BigDecimal.valueOf(
                    PriceConstants.calculateCost(context.aiType(), context.modelName(), inputTokens, outputTokens)
            );

            log.info("Audit tokens - input: {}, output: {}, cost: ${}", inputTokens, outputTokens, cost);

            String auditResult = extractAuditAnalysis(rawResponse);
            log.info("Extracted audit result, length: {}", auditResult != null ? auditResult.length() : 0);

            if (auditResult == null || auditResult.isBlank()) {
                log.error("Failed to extract audit result from raw response");
                updateFeedbackAsFailed(context.feedbackId(), "Failed to extract audit result from AI response");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Failed",
                        "error", "Failed to extract audit result",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            int score = extractScoreFromContent(auditResult);

            int totalTokens = inputTokens + outputTokens;
            String contentWithCost = appendCostInfo(auditResult, totalTokens, cost);

            updateFeedbackAsCompleted(context.feedbackId(), contentWithCost, score, cost);

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Audit complete",
                    "status", "Done",
                    "feedbackId", context.feedbackId(),
                    "score", score,
                    "cost", cost.doubleValue()
            ));

        } catch (Exception e) {
            log.error("Project audit failed for {}: {}", context.repoFullName(), e.getMessage(), e);
            updateFeedbackAsFailed(context.feedbackId(), "Audit failed: " + e.getMessage());
            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Error",
                    "error", e.getMessage(),
                    "feedbackId", context.feedbackId()
            ));
        }
    }
    private String appendCostInfo(String content, int totalTokens, BigDecimal cost) {
        if (content == null) {
            content = "";
        }

        return content + "\n\n---\n\n**Estimated Cost**\n\n" +
                "Tokens: " + String.format("%,d", totalTokens) + " , Total: $" +
                String.format("%.3f", cost) + " USD";
    }

    private String getProjectAuditPrompt() {
        return promptService.getPromptTemplate(
                "project_audit_prompt",
                PromptConstants.DEFAULT_PROJECT_AUDIT_PROMPT
        );
    }

    private String buildAuditPromptContent(ProjectAuditData auditData) {
        StringBuilder content = new StringBuilder();

        content.append("PROJECT AUDIT REPORT\n");
        content.append("====================\n\n");

        content.append("Repository: ").append(auditData.getRepoFullName()).append("\n");
        content.append("Default Branch: ").append(auditData.getDefaultBranch()).append("\n");
        content.append("Available Branches: ").append(String.join(", ", auditData.getBranches())).append("\n\n");

        content.append("PROJECT METRICS\n");
        content.append("---------------\n");
        content.append("Total Files: ").append(auditData.getMetrics().getTotalFiles()).append("\n");
        content.append("Total Directories: ").append(auditData.getMetrics().getTotalDirectories()).append("\n");
        content.append("Estimated Lines of Code: ").append(auditData.getMetrics().getEstimatedLinesOfCode()).append("\n");
        content.append("Detected Technologies: ").append(String.join(", ", auditData.getMetrics().getDetectedTechnologies())).append("\n");
        content.append("Detected Frameworks: ").append(String.join(", ", auditData.getMetrics().getDetectedFrameworks())).append("\n\n");

        content.append("FILES BY EXTENSION\n");
        content.append("------------------\n");
        auditData.getMetrics().getFilesByExtension().forEach((ext, count) ->
                content.append(ext).append(": ").append(count).append("\n")
        );
        content.append("\n");

        content.append("FILES BY TOP DIRECTORY\n");
        content.append("----------------------\n");
        auditData.getMetrics().getFilesByDirectory().forEach((dir, count) ->
                content.append(dir).append(": ").append(count).append("\n")
        );
        content.append("\n");

        content.append("PROJECT STRUCTURE\n");
        content.append("-----------------\n");
        content.append(auditData.getProjectTree()).append("\n\n");

        if (auditData.getPomXml() != null) {
            content.append("POM.XML (Maven Dependencies)\n");
            content.append("----------------------------\n");
            content.append(auditData.getPomXml()).append("\n\n");
        }

        if (auditData.getBuildGradle() != null) {
            content.append("BUILD.GRADLE (Gradle Dependencies)\n");
            content.append("-----------------------------------\n");
            content.append(auditData.getBuildGradle()).append("\n\n");
        }

        if (auditData.getPackageJson() != null) {
            content.append("PACKAGE.JSON (Node.js Dependencies)\n");
            content.append("------------------------------------\n");
            content.append(auditData.getPackageJson()).append("\n\n");
        }

        if (auditData.getConfigFiles() != null && !auditData.getConfigFiles().isEmpty()) {
            content.append("CONFIGURATION FILES\n");
            content.append("-------------------\n");
            for (ProjectAuditData.ConfigFile configFile : auditData.getConfigFiles()) {
                content.append("\nFile: ").append(configFile.getPath()).append("\n");
                content.append("---\n");
                content.append(configFile.getContent()).append("\n");
            }
            content.append("\n");
        }

        return content.toString();
    }

    private int estimateInputTokens(String systemPrompt, String auditContent) {
        int promptTokens = systemPrompt.length() / 4;
        int contentTokens = auditContent.length() / 4;
        return promptTokens + contentTokens;
    }

    /**
     * Extracts the audit analysis from the AI response.
     * Handles multiple response formats:
     * 1. Anthropic API format with content array
     * 2. OpenAI format with direct text
     * 3. Custom JSON with various field names
     * 4. Plain text responses
     */
    private String extractAuditAnalysis(String rawResponse) {
        if (rawResponse == null || rawResponse.isBlank()) {
            log.warn("Raw response is null or blank");
            return "No audit analysis generated";
        }

        try {
            JsonNode rootNode = objectMapper.readTree(rawResponse);

            if (rootNode.has("content") && rootNode.get("content").isArray()) {
                JsonNode contentArray = rootNode.get("content");

                for (JsonNode contentItem : contentArray) {
                    if (contentItem.has("type") && "text".equals(contentItem.get("type").asText())) {
                        String text = contentItem.get("text").asText();
                        if (text != null && !text.isBlank()) {
                            log.info("Extracted audit analysis from content array, length: {}", text.length());
                            return text;
                        }
                    }
                }
                log.warn("Content array found but no text type with content");
            }

            String[] possibleFields = {"analysis", "audit", "report", "text", "generalFeedback", "content"};
            for (String field : possibleFields) {
                if (rootNode.has(field)) {
                    JsonNode fieldNode = rootNode.get(field);

                    if (fieldNode.isTextual()) {
                        String text = fieldNode.asText();
                        if (!text.isBlank()) {
                            log.info("Extracted analysis from '{}' field", field);
                            return text;
                        }
                    }

                    if (fieldNode.isObject() && fieldNode.has("text")) {
                        String text = fieldNode.get("text").asText();
                        if (!text.isBlank()) {
                            log.info("Extracted analysis from '{}.text' field", field);
                            return text;
                        }
                    }
                }
            }

            StringBuilder fieldNames = new StringBuilder();
            rootNode.fieldNames().forEachRemaining(field -> {
                if (fieldNames.length() > 0) fieldNames.append(", ");
                fieldNames.append(field);
            });
            log.warn("JSON parsed but no recognized structure. Available fields: {}", fieldNames);

        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            log.debug("Could not parse as JSON, trying plain text extraction: {}", e.getMessage());
        }

        String cleaned = rawResponse.trim();

        if (cleaned.startsWith("```json")) {
            cleaned = cleaned.replaceFirst("^```json\\s*", "").replaceFirst("```\\s*$", "");
            try {
                return extractAuditAnalysis(cleaned);
            } catch (Exception e) {
                log.debug("Failed to parse cleaned JSON: {}", e.getMessage());
            }
        }

        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```[a-zA-Z]*\\s*", "").replaceFirst("```\\s*$", "");
        }

        if (cleaned.length() > 100) {
            log.info("Using cleaned raw response as audit analysis (length: {})", cleaned.length());
            return cleaned;
        }

        log.error("Failed to extract meaningful audit analysis from response");
        return "Unable to extract audit analysis from AI response";
    }

    private int extractScoreFromContent(String content) {
        if (content == null || content.isBlank()) {
            return 0;
        }

        try {
            Pattern pattern = Pattern.compile(
                    "(?:Overall\\s*)?(?:Score|Rating):\\s*(\\d{1,3})|" +
                            "(?:Project\\s*)?(?:Health\\s*)?Score:\\s*(\\d{1,3})|" +
                            "\\*\\*(?:Overall\\s*)?Score\\*\\*:\\s*(\\d{1,3})|" +
                            "(\\d{1,3})\\s*/\\s*100",
                    Pattern.CASE_INSENSITIVE);
            Matcher matcher = pattern.matcher(content);

            if (matcher.find()) {
                for (int i = 1; i <= matcher.groupCount(); i++) {
                    String group = matcher.group(i);
                    if (group != null && !group.isBlank()) {
                        int score = Integer.parseInt(group);
                        // Clamp between 0 and 100
                        int clampedScore = Math.min(100, Math.max(0, score));
                        log.info("Extracted score: {}", clampedScore);
                        return clampedScore;
                    }
                }
            }

            log.info("No score pattern found in content, defaulting to 0");
        } catch (Exception e) {
            log.warn("Could not extract score from content: {}", e.getMessage());
        }

        return 0;
    }

    @Transactional
    public void updateFeedbackAsCompleted(Long feedbackId, String comment, int score, BigDecimal cost) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        feedback.setComment(comment);
        feedback.setRate(score);
        feedback.setCost(cost);
        feedback.setStatus(FeedbackStatus.COMPLETED);
        feedbackRepository.save(feedback);

        log.info("Feedback {} updated: status=COMPLETED, score={}, cost=${}, comment length={}",
                feedbackId, score, cost, comment != null ? comment.length() : 0);
    }

    @Transactional
    public void updateFeedbackAsFailed(Long feedbackId, String errorMessage) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        feedback.setComment(errorMessage);
        feedback.setStatus(FeedbackStatus.FAILED);
        feedbackRepository.save(feedback);

        log.warn("Feedback {} marked as FAILED: {}", feedbackId, errorMessage);
    }

    private void sendWsUpdate(String username, Map<String, Object> payload) {
        try {
            messagingTemplate.convertAndSend("/topic/feedback/" + username, payload);
        } catch (Exception e) {
            log.warn("Failed to send WebSocket update: {}", e.getMessage());
        }
    }
}