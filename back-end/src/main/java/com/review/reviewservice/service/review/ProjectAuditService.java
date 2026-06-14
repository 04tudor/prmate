package com.review.reviewservice.service.review;

import com.review.reviewservice.constants.PriceConstants;
import com.review.reviewservice.constants.PromptConstants;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.ProjectAuditData;
import com.review.reviewservice.dto.RepoAnalysisContext;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.service.FeedbackUpdateService;
import com.review.reviewservice.service.ai.AiClientService;
import com.review.reviewservice.service.ai.AiPromptService;
import com.review.reviewservice.service.RepositoryService;
import com.review.reviewservice.service.scm.SourceControlServiceRouter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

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

    private final SourceControlServiceRouter sourceControlServiceRouter;
    private final AiClientService aiClientService;
    private final RepositoryService repositoryService;
    private final FeedbackRepository feedbackRepository;
    private final FeedbackUpdateService feedbackUpdateService;
    private final AiPromptService promptService;
    private final ReviewResponseService reviewResponseService;
    private final SimpMessagingTemplate messagingTemplate;

    /**
     * analysis of the project structure, architecture, and quality.
     */
    public void auditProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel) {
        auditProjectAsync(repoId, branch, username, overrideAi, overrideModel, SourceControlServiceRouter.BITBUCKET);
    }

    public void auditProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel, String registrationId) {
        auditProjectAsync(repoId, branch, username, overrideAi, overrideModel, null, registrationId);
    }

    public void auditProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel, Long existingFeedbackId) {
        auditProjectAsync(repoId, branch, username, overrideAi, overrideModel, existingFeedbackId, SourceControlServiceRouter.BITBUCKET);
    }

    public void auditProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel, Long existingFeedbackId, String registrationId) {
        RepoAnalysisContext context = feedbackUpdateService.prepareAuditContext(repoId, username, overrideAi, overrideModel, existingFeedbackId);

        String branchToUse = branch;
        if (existingFeedbackId != null && branchToUse == null) {
            com.review.reviewservice.model.entity.Feedback feedback = feedbackRepository.findById(existingFeedbackId).orElse(null);
            if (feedback != null && feedback.getBranch() != null) {
                branchToUse = feedback.getBranch();
            }
        }

        String finalBranchToUse = branchToUse;
        CompletableFuture.runAsync(() -> {
            try {
                executeAudit(context, finalBranchToUse, username, registrationId);
            } catch (Exception e) {
                log.error("Async audit failed for repo {}: {}", repoId, e.getMessage(), e);
                feedbackUpdateService.markFailed(context.feedbackId(), "Audit failed: " + e.getMessage());
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Error",
                        "error", e.getMessage(),
                        "feedbackId", context.feedbackId()
                ));
            }
        });
    }


    private void executeAudit(RepoAnalysisContext context, String branch, String username, String registrationId) {
        try {
            String targetBranch = (branch == null || branch.isBlank()) ? null : branch.trim();

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Collecting project structure",
                    "branch", targetBranch != null ? targetBranch : "default",
                    "feedbackId", context.feedbackId()
            ));

            ProjectAuditData auditData = sourceControlServiceRouter
                    .resolve(registrationId)
                    .collectProjectAuditData(context.repoFullName(), targetBranch, username);

            if (auditData == null) {
                feedbackUpdateService.markFailed(context.feedbackId(),"Could not collect project audit data");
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
                feedbackUpdateService.markFailed(context.feedbackId(), "AI returned empty response");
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

            BigDecimal cost = PriceConstants.calculateCost(context.aiType(), context.modelName(), inputTokens, outputTokens);

            log.info("Audit tokens - input: {}, output: {}, cost: ${}", inputTokens, outputTokens, cost);

            if (reviewResponseService.isResponseTruncated(rawResponse, context.aiType())) {
                String error = "AI response reached the output token limit and the audit is incomplete. Please retry.";
                log.warn("Audit response was truncated for feedback {} using {} / {}",
                        context.feedbackId(), context.aiType(), context.modelName());
                feedbackUpdateService.markFailed(context.feedbackId(), error);
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Failed",
                        "error", error,
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            String auditResult = reviewResponseService.extractContentForAudit(rawResponse, context.aiType());
            log.info("Extracted audit result, length: {}", auditResult.length());

            if (auditResult.isBlank()) {
                log.error("Failed to extract audit result from raw response");
                feedbackUpdateService.markFailed(context.feedbackId(), "Failed to extract audit result from AI response");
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

            feedbackUpdateService.markCompleted(context.feedbackId(), contentWithCost, score, cost, targetBranch);

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Audit complete",
                    "status", "Done",
                    "feedbackId", context.feedbackId(),
                    "score", score,
                    "cost", cost.doubleValue()
            ));

        } catch (Exception e) {
            log.error("Project audit failed for {}: {}", context.repoFullName(), e.getMessage(), e);
            feedbackUpdateService.markFailed(context.feedbackId(), "Audit failed: " + e.getMessage());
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

    private void sendWsUpdate(String username, Map<String, Object> payload) {
        try {
            messagingTemplate.convertAndSend("/topic/feedback/" + username, payload);
        } catch (Exception e) {
            log.warn("Failed to send WebSocket update: {}", e.getMessage());
        }
    }
}
