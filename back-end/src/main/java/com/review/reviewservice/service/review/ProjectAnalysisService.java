package com.review.reviewservice.service.review;

import com.review.reviewservice.constants.PriceConstants;
import com.review.reviewservice.constants.PromptConstants;
import com.review.reviewservice.constants.ReviewConstants;
import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.ProjectAuditData;
import com.review.reviewservice.dto.RepoAnalysisContext;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.repository.FeedbackRepository;
import com.review.reviewservice.service.RepositoryService;
import com.review.reviewservice.service.ai.AiClientService;
import com.review.reviewservice.service.ai.AiPromptService;
import com.review.reviewservice.service.scm.SourceControlService;
import com.review.reviewservice.service.scm.SourceControlServiceRouter;
import com.review.reviewservice.util.ReviewScoreExtractor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProjectAnalysisService {

    private final SourceControlServiceRouter sourceControlServiceRouter;
    private final AiClientService aiClientService;
    private final RepositoryService repositoryService;
    private final FeedbackRepository feedbackRepository;
    private final AiPromptService promptService;
    private final ReviewResponseService reviewResponseService;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public void analyzeProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel) {
        analyzeProjectAsync(repoId, branch, username, overrideAi, overrideModel, SourceControlServiceRouter.BITBUCKET);
    }

    @Transactional
    public void analyzeProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel, String registrationId) {
        analyzeProjectAsync(repoId, branch, username, overrideAi, overrideModel, null, registrationId);
    }

    @Transactional
    public void analyzeProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel, Long existingFeedbackId) {
        analyzeProjectAsync(repoId, branch, username, overrideAi, overrideModel, existingFeedbackId, SourceControlServiceRouter.BITBUCKET);
    }

    @Transactional
    public void analyzeProjectAsync(Long repoId, String branch, String username, String overrideAi, String overrideModel, Long existingFeedbackId, String registrationId) {
        RepoAnalysisContext context = prepareAnalysisContext(repoId, username, overrideAi, overrideModel, existingFeedbackId);

        String branchToUse = branch;
        if (existingFeedbackId != null && branchToUse == null) {
            Feedback feedback = feedbackRepository.findById(existingFeedbackId).orElse(null);
            if (feedback != null && feedback.getBranch() != null) {
                branchToUse = feedback.getBranch();
            }
        }

        String finalBranchToUse = branchToUse;
        CompletableFuture.runAsync(() -> {
            try {
                executeAnalysis(context, finalBranchToUse, username, registrationId);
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

    private RepoAnalysisContext prepareAnalysisContext(Long repoId, String username, String overrideAi, String overrideModel, Long existingFeedbackId) {
        RepositoryEntity repository = repositoryService.getRepositoryEntityById(repoId, username);
        String repoFullName = repository.getFullName();
        String aiType = StringConstants.DEFAULT_REPOSITORY_AI_NAME;
        String modelName = StringConstants.DEFAULT_REPOSITORY_AI_MODEL;

        if (repository.getAiModel() != null) {
            aiType = repository.getAiModel().getAi();
            modelName = repository.getAiModel().getModel();
        }

        if (overrideAi != null && !overrideAi.isBlank() && overrideModel != null && !overrideModel.isBlank()) {
            aiType = overrideAi;
            modelName = overrideModel;
        }

        Feedback feedback;
        if (existingFeedbackId != null) {
            feedback = feedbackRepository.findById(existingFeedbackId)
                    .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + existingFeedbackId));
            feedback.setComment("Analysis in progress...");
            feedback.setModel(aiType + "/" + modelName);
            feedback.setStatus(com.review.reviewservice.dto.FeedbackStatus.PROCESSING);
        } else {
            feedback = new Feedback();
            feedback.setRepository(repository);
            feedback.setRepoFullName(repoFullName);
            feedback.setComment("Analysis in progress...");
            feedback.setModel(aiType + "/" + modelName);
            feedback.setReviewedByUsername(username);
            feedback.setStatus(com.review.reviewservice.dto.FeedbackStatus.PROCESSING);
            feedback.setFeedbackType(com.review.reviewservice.dto.FeedbackType.PROJECT_ANALYSIS);
            feedback.setRate(0);
        }
        feedback = feedbackRepository.save(feedback);

        sendWsUpdate(username, Map.of(
                StringConstants.STAGE_KEY, "Starting project analysis",
                "repoFullName", repoFullName,
                "feedbackId", feedback.getId()
        ));

        return new RepoAnalysisContext(repoId, repoFullName, aiType, modelName, feedback.getId());
    }

    private void executeAnalysis(RepoAnalysisContext context, String branch, String username, String registrationId) {
        try {
            SourceControlService sourceControlService = sourceControlServiceRouter.resolve(registrationId);

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Collecting project structure",
                    "feedbackId", context.feedbackId()
            ));

            String targetBranch = (branch == null || branch.isBlank()) ? null : branch.trim();
            ProjectAuditData auditData = sourceControlService.collectProjectAuditData(context.repoFullName(), targetBranch, username);

            if (auditData == null) {
                updateFeedbackAsFailed(context.feedbackId(), "Could not collect project audit data");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Failed",
                        "error", "Could not collect project audit data",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Collecting source files",
                    "feedbackId", context.feedbackId()
            ));

            List<FileData> files = sourceControlService.getAllRepositoryFilesForProjectAnalysis(context.repoFullName(), targetBranch, username);
            if (files.isEmpty()) {
                updateFeedbackAsFailed(context.feedbackId(), "No code files found in repository");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "No files found",
                        "error", "No code files found in repository",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            log.info("Collected {} files for project analysis in {}", files.size(), context.repoFullName());

            List<AnalysisBatch> batches = buildBatches(files);
            if (batches.isEmpty()) {
                updateFeedbackAsFailed(context.feedbackId(), "No analyzable batches were created");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Failed",
                        "error", "No analyzable batches were created",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            List<String> batchReports = new ArrayList<>();
            int totalInputTokens = 0;
            int totalOutputTokens = 0;
            BigDecimal totalCost = BigDecimal.ZERO;

            for (int i = 0; i < batches.size(); i++) {
                AnalysisBatch batch = batches.get(i);
                int batchNumber = i + 1;

                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Analyzing batch " + batchNumber + " of " + batches.size(),
                        "batchIndex", batchNumber,
                        "batchCount", batches.size(),
                        "filesCount", batch.files().size(),
                        "feedbackId", context.feedbackId()
                ));

                AnalysisRunResult batchResult = runAnalysisPhase(
                        username,
                        context.aiType(),
                        context.modelName(),
                        buildBatchPrompt(auditData, batch, batchNumber, batches.size()),
                        batch.files().stream().map(this::formatFileForAnalysis).collect(Collectors.toList())
                );

                totalInputTokens += batchResult.inputTokens();
                totalOutputTokens += batchResult.outputTokens();
                totalCost = totalCost.add(batchResult.cost());
                batchReports.add(formatBatchReport(batch, batchNumber, batchResult.content()));
            }

            ReductionResult reductionResult = reduceBatchReportsIfNeeded(
                    username,
                    context,
                    auditData,
                    batchReports
            );

            batchReports = reductionResult.reports();
            totalInputTokens += reductionResult.inputTokens();
            totalOutputTokens += reductionResult.outputTokens();
            totalCost = totalCost.add(reductionResult.cost());

            SpecialistPassResult specialistPassResult = runSpecialistPasses(
                    username,
                    context,
                    auditData,
                    files
            );

            batchReports.addAll(specialistPassResult.reports());
            totalInputTokens += specialistPassResult.inputTokens();
            totalOutputTokens += specialistPassResult.outputTokens();
            totalCost = totalCost.add(specialistPassResult.cost());

            SynthesisPreparation synthesisPreparation = prepareSynthesisPayload(
                    username,
                    context,
                    auditData,
                    batches.size(),
                    batchReports
            );

            batchReports = synthesisPreparation.reports();
            totalInputTokens += synthesisPreparation.inputTokens();
            totalOutputTokens += synthesisPreparation.outputTokens();
            totalCost = totalCost.add(synthesisPreparation.cost());

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Synthesizing final report",
                    "progressIndex", 1,
                    "progressTotal", 1,
                    "progressLabel", "Report",
                    "feedbackId", context.feedbackId()
            ));

            AnalysisRunResult synthesisResult = runAnalysisPhase(
                    username,
                    context.aiType(),
                    context.modelName(),
                    buildSynthesisPrompt(
                            auditData,
                            batches.size(),
                            batchReports.size(),
                            synthesisPreparation.largeRepoMode()
                    ),
                    List.of(buildSynthesisInput(
                            auditData,
                            batchReports,
                            synthesisPreparation.useCompactSnapshot()
                    ))
            );

            totalInputTokens += synthesisResult.inputTokens();
            totalOutputTokens += synthesisResult.outputTokens();
            totalCost = totalCost.add(synthesisResult.cost());

            String finalContent = synthesisResult.content().trim();
            if (finalContent.isBlank()) {
                updateFeedbackAsFailed(context.feedbackId(), "Failed to extract final project analysis");
                sendWsUpdate(username, Map.of(
                        StringConstants.STAGE_KEY, "Failed",
                        "error", "Failed to extract final project analysis",
                        "feedbackId", context.feedbackId()
                ));
                return;
            }

            if (synthesisResult.truncated()) {
                finalContent = finalContent + "\n\n> Warning: The model reached its output limit while synthesizing the final report.";
            }

            int score = extractRateFromContent(finalContent);
            String contentWithCost = appendCostInfo(finalContent, totalInputTokens + totalOutputTokens, totalCost);

            updateFeedbackAsCompleted(context.feedbackId(), contentWithCost, score, totalCost, targetBranch);

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Analysis complete",
                    "status", "Done",
                    "feedbackId", context.feedbackId(),
                    "rate", score,
                    "filesCount", files.size(),
                    "batchCount", batches.size(),
                    "cost", totalCost.doubleValue()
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

    private List<AnalysisBatch> buildBatches(List<FileData> files) {
        List<FileData> ordered = files.stream()
                .filter(Objects::nonNull)
                .filter(file -> file.getPath() != null && file.getContent() != null)
                .sorted(Comparator
                        .comparingInt((FileData file) -> batchPriority(file.getPath()))
                        .thenComparing(FileData::getPath, String.CASE_INSENSITIVE_ORDER))
                .toList();

        List<AnalysisBatch> batches = new ArrayList<>();
        List<FileData> current = new ArrayList<>();
        int currentChars = 0;
        int totalChars = ordered.stream()
                .mapToInt(this::estimateFileChars)
                .sum();
        int targetBatchCount = Math.max(1, Math.min(
                ReviewConstants.PROJECT_ANALYSIS_MAX_REDUCTION_BATCHES,
                (int) Math.ceil(ordered.size() / (double) ReviewConstants.PROJECT_ANALYSIS_MAX_BATCH_FILES)
        ));
        int effectiveCharLimit = Math.min(
                90_000,
                Math.max(
                        ReviewConstants.PROJECT_ANALYSIS_MAX_BATCH_CHARS,
                        (int) Math.ceil(totalChars / (double) targetBatchCount)
                )
        );

        for (FileData file : ordered) {
            int fileChars = estimateFileChars(file);
            boolean shouldSplit = !current.isEmpty() && (
                    current.size() >= ReviewConstants.PROJECT_ANALYSIS_MAX_BATCH_FILES
                            || currentChars + fileChars > effectiveCharLimit
            );

            if (shouldSplit) {
                batches.add(new AnalysisBatch(batches.size() + 1, new ArrayList<>(current)));
                current.clear();
                currentChars = 0;
            }

            current.add(file);
            currentChars += fileChars;
        }

        if (!current.isEmpty()) {
            batches.add(new AnalysisBatch(batches.size() + 1, new ArrayList<>(current)));
        }

        return batches;
    }

    private int batchPriority(String path) {
        String normalized = path.toLowerCase(Locale.ROOT);

        if (normalized.endsWith("pom.xml") || normalized.endsWith("build.gradle") || normalized.endsWith("build.gradle.kts")
                || normalized.endsWith("package.json") || normalized.endsWith("package-lock.json")
                || normalized.endsWith("yarn.lock") || normalized.endsWith("pnpm-lock.yaml")
                || normalized.endsWith("application.yml") || normalized.endsWith("application.yaml")
                || normalized.endsWith("application.properties")) {
            return 0;
        }

        if (normalized.contains("/test/") || normalized.contains("\\test\\")) {
            return 2;
        }

        return 1;
    }

    private AnalysisRunResult runAnalysisPhase(
            String username,
            String aiType,
            String modelName,
            String systemPrompt,
            List<String> fileMessages) {

        String rawResponse = aiClientService.callReview(username, aiType, modelName, systemPrompt, fileMessages);

        int[] usage = reviewResponseService.extractUsage(rawResponse, aiType);
        int inputTokens = usage[0];
        int outputTokens = usage[1];

        if (inputTokens == 0) {
            inputTokens = estimateInputTokens(systemPrompt, fileMessages);
        }

        BigDecimal cost = PriceConstants.calculateCost(aiType, modelName, inputTokens, outputTokens);
        String content = reviewResponseService.extractContentForAudit(rawResponse, aiType).trim();

        return new AnalysisRunResult(
                content,
                inputTokens,
                outputTokens,
                cost,
                reviewResponseService.isResponseTruncated(rawResponse, aiType)
        );
    }

    private String buildBatchPrompt(ProjectAuditData auditData, AnalysisBatch batch, int batchNumber, int totalBatches) {
        return buildBatchInstructionPrompt(batchNumber, totalBatches)
                + "\n\n"
                + buildCompactRepositorySnapshot(auditData)
                + "\n\n"
                + "File batch: " + batchNumber + " of " + totalBatches + ".\n"
                + "Analyze every supplied file and include every concrete bug or high-confidence defect you can support from these files and their direct interactions.\n"
                + "Do not stop after the top issues. Keep distinct bugs separate unless they are clearly the same root cause.\n";
    }

    private SpecialistPassResult runSpecialistPasses(
            String username,
            RepoAnalysisContext context,
            ProjectAuditData auditData,
            List<FileData> files) {

        List<String> reports = new ArrayList<>();
        int totalInputTokens = 0;
        int totalOutputTokens = 0;
        BigDecimal totalCost = BigDecimal.ZERO;

        List<FileData> securityFiles = selectSpecialistFiles(files, SpecialistPass.SECURITY_CONFIG_BUILD);
        if (!securityFiles.isEmpty()) {
            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Running specialist pass: security, config, build",
                    "feedbackId", context.feedbackId()
            ));

            AnalysisRunResult result = runAnalysisPhase(
                    username,
                    context.aiType(),
                    context.modelName(),
                    buildSpecialistPrompt(auditData, SpecialistPass.SECURITY_CONFIG_BUILD),
                    securityFiles.stream().map(this::formatFileForAnalysis).collect(Collectors.toList())
            );

            reports.add(formatSpecialistReport(SpecialistPass.SECURITY_CONFIG_BUILD, securityFiles, result.content()));
            totalInputTokens += result.inputTokens();
            totalOutputTokens += result.outputTokens();
            totalCost = totalCost.add(result.cost());
        }

        List<FileData> runtimeFiles = selectSpecialistFiles(files, SpecialistPass.RUNTIME_PERSISTENCE_UNREACHABLE);
        if (!runtimeFiles.isEmpty()) {
            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Running specialist pass: runtime, persistence, unreachable",
                    "feedbackId", context.feedbackId()
            ));

            AnalysisRunResult result = runAnalysisPhase(
                    username,
                    context.aiType(),
                    context.modelName(),
                    buildSpecialistPrompt(auditData, SpecialistPass.RUNTIME_PERSISTENCE_UNREACHABLE),
                    runtimeFiles.stream().map(this::formatFileForAnalysis).collect(Collectors.toList())
            );

            reports.add(formatSpecialistReport(SpecialistPass.RUNTIME_PERSISTENCE_UNREACHABLE, runtimeFiles, result.content()));
            totalInputTokens += result.inputTokens();
            totalOutputTokens += result.outputTokens();
            totalCost = totalCost.add(result.cost());
        }

        return new SpecialistPassResult(reports, totalInputTokens, totalOutputTokens, totalCost);
    }

    private List<FileData> selectSpecialistFiles(List<FileData> files, SpecialistPass pass) {
        List<FileData> ordered = files.stream()
                .filter(Objects::nonNull)
                .filter(file -> file.getPath() != null && file.getContent() != null)
                .filter(file -> specialistScore(file, pass) > 0)
                .sorted(Comparator
                        .comparingInt((FileData file) -> specialistScore(file, pass))
                        .reversed()
                        .thenComparing(FileData::getPath, String.CASE_INSENSITIVE_ORDER))
                .toList();

        List<FileData> selected = new ArrayList<>();
        int chars = 0;
        for (FileData file : ordered) {
            if (selected.size() >= ReviewConstants.PROJECT_ANALYSIS_SPECIALIST_MAX_FILES) {
                break;
            }

            int fileChars = estimateFileChars(file);
            if (!selected.isEmpty() && chars + fileChars > ReviewConstants.PROJECT_ANALYSIS_SPECIALIST_MAX_CHARS) {
                continue;
            }

            selected.add(file);
            chars += fileChars;
        }

        return selected;
    }

    private int specialistScore(FileData file, SpecialistPass pass) {
        String path = file.getPath().toLowerCase(Locale.ROOT);
        String content = file.getContent().toLowerCase(Locale.ROOT);

        return switch (pass) {
            case SECURITY_CONFIG_BUILD -> securityConfigBuildScore(path, content);
            case RUNTIME_PERSISTENCE_UNREACHABLE -> runtimePersistenceUnreachableScore(path, content);
        };
    }

    private int securityConfigBuildScore(String path, String content) {
        int score = 0;

        if (path.endsWith("pom.xml") || path.endsWith("build.gradle") || path.endsWith("build.gradle.kts")
                || path.endsWith("package.json") || path.endsWith("dockerfile")
                || path.endsWith("docker-compose.yml") || path.endsWith("docker-compose.yaml")) {
            score += 12;
        }
        if (path.contains("security") || path.contains("auth") || path.contains("oauth")
                || path.contains("token") || path.contains("permission") || path.contains("webhook")) {
            score += 10;
        }
        if (path.endsWith(".yml") || path.endsWith(".yaml") || path.endsWith(".properties")
                || path.endsWith(".xml") || path.endsWith(".json")) {
            score += 5;
        }
        if (content.contains("permitall") || content.contains("hasrole") || content.contains("preauthorize")
                || content.contains("client-secret") || content.contains("api-key")
                || content.contains("password") || content.contains("secret") || content.contains("webhook")) {
            score += 8;
        }
        if (content.contains("<dependency") || content.contains("<plugin") || content.contains("<build>")
                || content.contains("spring-boot-maven-plugin") || content.contains("maven-surefire-plugin")) {
            score += 6;
        }

        return score;
    }

    private int runtimePersistenceUnreachableScore(String path, String content) {
        int score = 0;

        if (path.contains("/service/") || path.contains("\\service\\")
                || path.contains("/controller/") || path.contains("\\controller\\")
                || path.contains("/repository/") || path.contains("\\repository\\")
                || path.contains("/entity/") || path.contains("\\entity\\")
                || path.contains("/migration") || path.contains("/changelog") || path.endsWith(".sql")) {
            score += 9;
        }
        if (content.contains("@transactional") || content.contains("entitymanager")
                || content.contains("repository") || content.contains("jdbc")
                || content.contains("return null") || content.contains("throw new")
                || content.contains("if (false)") || content.contains("while (false)")
                || content.contains("unreachable") || content.contains("never happens")
                || content.contains("catch (exception") || content.contains("catch (runtimeexception")) {
            score += 8;
        }
        if (content.contains("optional.get(") || content.contains(".get()")
                || content.contains("null") || content.contains("isempty()")
                || content.contains("isempty(") || content.contains("else if")) {
            score += 4;
        }

        if (path.contains("/test/") || path.contains("\\test\\")) {
            score -= 6;
        }

        return Math.max(score, 0);
    }

    private String buildSpecialistPrompt(ProjectAuditData auditData, SpecialistPass pass) {
        return switch (pass) {
            case SECURITY_CONFIG_BUILD -> """
                    You are performing a specialist project-analysis pass focused on security, configuration, and build behavior.

                    Goal:
                    - Find concrete defects in security-sensitive code, configuration, exposed secrets, public endpoints, authorization rules, webhook handling, environment assumptions, and build/runtime setup.
                    - Inspect build and dependency files such as `pom.xml`, Gradle files, package metadata, Docker files, and deployment config only for concrete defects that can realistically break runtime behavior, packaging, dependency resolution, plugin execution, or environment compatibility.
                    - Do not produce a generic dependency audit. Only report concrete bugs and high-confidence failure modes.

                    Output:
                    1. A very short specialist summary.
                    2. A Markdown table titled "Findings" with columns: Severity | Location | What Breaks | Evidence | Fix.
                    3. A short "Secondary Notes" section for inferred issues or missing context.
                    4. `Score: <number> - <brief explanation>`

                    Rules:
                    - Include all distinct concrete bugs found in the supplied files.
                    - Prefer findings about broken auth, unsafe public access, secret exposure, broken environment assumptions, invalid plugin/build configuration, dependency or packaging mismatches, and deployment-risky config.
                    - Keep duplicate symptoms merged only when they are clearly the same root cause.
                    - Do not report style-only or best-practice-only observations.
                    """;
            case RUNTIME_PERSISTENCE_UNREACHABLE -> """
                    You are performing a specialist project-analysis pass focused on runtime correctness, persistence, transactionality, and unreachable logic.

                    Goal:
                    - Find concrete runtime bugs, null/empty handling defects, persistence and migration issues, transaction boundary problems, swallowed exceptions, and logic that cannot execute as written.
                    - Report unreachable code, dead branches, impossible conditions, and logic paths that can never execute only when the code clearly supports that conclusion.
                    - Focus on practical defects, not cleanup suggestions.

                    Output:
                    1. A very short specialist summary.
                    2. A Markdown table titled "Findings" with columns: Severity | Location | What Breaks | Evidence | Fix.
                    3. A short "Secondary Notes" section for inferred issues or missing context.
                    4. `Score: <number> - <brief explanation>`

                    Rules:
                    - Include all distinct concrete bugs found in the supplied files.
                    - Prefer findings about transaction and persistence failures, broken migration behavior, invalid assumptions, unreachable branches, impossible conditions, and hidden runtime failures.
                    - Keep duplicate symptoms merged only when they are clearly the same root cause.
                    - Do not report style-only or pure refactoring observations.
                    """;
        } + "\n\n" + buildCompactRepositorySnapshot(auditData);
    }

    private String formatSpecialistReport(SpecialistPass pass, List<FileData> files, String content) {
        StringBuilder sb = new StringBuilder();
        sb.append("Specialist Pass: ").append(pass.label()).append("\n");
        sb.append("Scope: ").append(joinLimited(files.stream().map(FileData::getPath).toList(), 12)).append("\n");
        sb.append(content == null || content.isBlank() ? "No findings returned." : content.trim());
        return sb.toString();
    }

    private String buildSynthesisPrompt(
            ProjectAuditData auditData,
            int batchCount,
            int reportCount,
            boolean largeRepoMode
    ) {
        String basePrompt = promptService.getPromptTemplate(
                "project_analysis_prompt",
                PromptConstants.DEFAULT_PROJECT_ANALYSIS_PROMPT
        );

        String largeRepoInstructions = largeRepoMode
                ? """
                LARGE-REPOSITORY MODE:
                - Keep the final report loss-minimizing but compact.
                - Prefer a dominant Markdown table over long prose.
                - Keep `## Confirmed Findings` strictly for concrete, repository-supported defects.
                - Move weakly supported, contextual, or lower-confidence items to `## Additional Risks / Inferences`.
                - Keep each table cell tight: `What Breaks`, `Evidence`, and `Fix` should each be one short sentence.
                - Carry forward only the strongest concrete evidence for a root cause instead of repeating many near-identical examples.
                - If the same root cause appears across many files, merge it into one finding and cite the strongest representative locations.
                - Minimize narrative text outside the required sections.
                """
                : "";

        return basePrompt
                + "\n\n"
                + buildDetailedRepositorySnapshot(auditData)
                + "\n\n"
                + "PHASE: FINAL SYNTHESIS\n"
                + "Merge " + reportCount + " analyses collected from " + batchCount + " general batch runs plus specialist passes into one repository-level report.\n"
                + "Include every concrete bug and high-confidence defect supported by the repository analysis.\n"
                + "Deduplicate only when two findings are clearly the same root cause. Do not compress away distinct lower-severity bugs.\n"
                + "Be explicit about confirmed issues versus inferences.\n"
                + "Keep `## Confirmed Findings` limited to concrete, evidence-backed defects.\n"
                + "Move weaker or partially inferred items to `## Additional Risks / Inferences`.\n"
                + "Carry forward compact findings: preserve the bug, strongest evidence, and fix direction, but remove repeated surrounding explanation.\n"
                + (largeRepoInstructions.isBlank() ? "\n" : "\n" + largeRepoInstructions + "\n")
                + "Required output sections:\n"
                + "## 1. Executive Summary\n"
                + "## 2. Confirmed Findings\n"
                + "## 3. Additional Risks / Inferences\n"
                + "## 4. Testing Gaps Worth Fixing\n"
                + "## 5. Overall Project Score\n"
                + "For confirmed findings, group by severity using `### Critical`, `### High`, `### Medium`, and `### Low` when applicable.\n"
                + "Within each severity group, prefer a Markdown table with columns: Severity | Location | What Breaks | Evidence | Fix.\n"
                + "Keep the summary to 2 to 4 sentences. The detail should be in the findings, not in generic prose.\n"
                + "Score severity strictly. One confirmed critical bug, security exposure, data corruption path, or tenant-isolation break should usually push the score below 40.\n"
                + "Multiple high-confidence high-severity issues should usually keep the score below 55.\n"
                + "Do not average critical bugs away with minor positives.\n"
                + "Output `Score: <number> - <brief explanation>` in the final score section.\n";
    }

    private SynthesisPreparation prepareSynthesisPayload(
            String username,
            RepoAnalysisContext context,
            ProjectAuditData auditData,
            int batchCount,
            List<String> batchReports) {

        List<String> currentReports = new ArrayList<>(batchReports);
        boolean useCompactSnapshot = false;
        boolean largeRepoMode = batchReports.size() > ReviewConstants.PROJECT_ANALYSIS_MAX_REDUCTION_GROUP_SIZE;
        int totalInputTokens = 0;
        int totalOutputTokens = 0;
        BigDecimal totalCost = BigDecimal.ZERO;

        int payloadChars = estimateSynthesisPayloadChars(auditData, batchCount, currentReports, false);
        if (payloadChars <= ReviewConstants.PROJECT_ANALYSIS_MAX_SYNTHESIS_INPUT_CHARS) {
            log.info("Final synthesis payload for {} uses {} chars across {} reports",
                    context.repoFullName(), payloadChars, currentReports.size());
            return new SynthesisPreparation(currentReports, false, largeRepoMode, totalInputTokens, totalOutputTokens, totalCost);
        }

        useCompactSnapshot = true;
        largeRepoMode = true;
        payloadChars = estimateSynthesisPayloadChars(auditData, batchCount, currentReports, true);

        int round = 1;
        while (payloadChars > ReviewConstants.PROJECT_ANALYSIS_MAX_SYNTHESIS_INPUT_CHARS && currentReports.size() > 1) {
            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Reducing final synthesis payload",
                    "progressIndex", round,
                    "progressTotal", round,
                    "progressLabel", "Synthesis",
                    "feedbackId", context.feedbackId()
            ));

            ReductionResult reductionResult = reduceReportsOneRound(
                    username,
                    context,
                    auditData,
                    currentReports,
                    round,
                    "payload reduction"
            );

            currentReports = reductionResult.reports();
            totalInputTokens += reductionResult.inputTokens();
            totalOutputTokens += reductionResult.outputTokens();
            totalCost = totalCost.add(reductionResult.cost());
            payloadChars = estimateSynthesisPayloadChars(auditData, batchCount, currentReports, true);
            round++;
        }

        log.info("Final synthesis payload for {} prepared with {} chars across {} reports (compactSnapshot={})",
                context.repoFullName(), payloadChars, currentReports.size(), useCompactSnapshot);

        return new SynthesisPreparation(currentReports, useCompactSnapshot, largeRepoMode, totalInputTokens, totalOutputTokens, totalCost);
    }

    private ReductionResult reduceBatchReportsIfNeeded(
            String username,
            RepoAnalysisContext context,
            ProjectAuditData auditData,
            List<String> batchReports) {

        if (batchReports.size() <= ReviewConstants.PROJECT_ANALYSIS_MAX_REDUCTION_BATCHES) {
            return new ReductionResult(batchReports, 0, 0, BigDecimal.ZERO);
        }

        int totalInputTokens = 0;
        int totalOutputTokens = 0;
        BigDecimal totalCost = BigDecimal.ZERO;
        List<String> currentReports = new ArrayList<>(batchReports);
        int round = 1;

        while (currentReports.size() > ReviewConstants.PROJECT_ANALYSIS_MAX_REDUCTION_BATCHES) {
            ReductionResult roundResult = reduceReportsOneRound(
                    username,
                    context,
                    auditData,
                    currentReports,
                    round,
                    "repository merge"
            );

            currentReports = roundResult.reports();
            totalInputTokens += roundResult.inputTokens();
            totalOutputTokens += roundResult.outputTokens();
            totalCost = totalCost.add(roundResult.cost());
            round++;
        }

        return new ReductionResult(currentReports, totalInputTokens, totalOutputTokens, totalCost);
    }

    private ReductionResult reduceReportsOneRound(
            String username,
            RepoAnalysisContext context,
            ProjectAuditData auditData,
            List<String> currentReports,
            int round,
            String stageLabel) {

        int groupSize = ReviewConstants.PROJECT_ANALYSIS_MAX_REDUCTION_GROUP_SIZE;
        int totalGroups = (int) Math.ceil(currentReports.size() / (double) groupSize);
        List<String> reducedReports = new ArrayList<>();
        int totalInputTokens = 0;
        int totalOutputTokens = 0;
        BigDecimal totalCost = BigDecimal.ZERO;

        for (int i = 0; i < totalGroups; i++) {
            int start = i * groupSize;
            int end = Math.min(currentReports.size(), start + groupSize);
            int groupNumber = i + 1;

            sendWsUpdate(username, Map.of(
                    StringConstants.STAGE_KEY, "Merging repository findings: group "  + groupNumber + " of " + totalGroups,
                    "progressIndex", groupNumber,
                    "progressTotal", totalGroups,
                    "progressLabel", "Group",
                    "feedbackId", context.feedbackId()
            ));

            AnalysisRunResult reductionResult = runAnalysisPhase(
                    username,
                    context.aiType(),
                    context.modelName(),
                    buildReductionPrompt(auditData, round, groupNumber, totalGroups, currentReports.size()),
                    List.of(buildReductionInput(currentReports.subList(start, end), start + 1, end))
            );

            totalInputTokens += reductionResult.inputTokens();
            totalOutputTokens += reductionResult.outputTokens();
            totalCost = totalCost.add(reductionResult.cost());
            reducedReports.add(formatReductionReport(round, groupNumber, totalGroups, start + 1, end, reductionResult.content()));
        }

        log.info("Completed {} round {} for {}: {} reports -> {} reports",
                stageLabel, round, context.repoFullName(), currentReports.size(), reducedReports.size());

        return new ReductionResult(reducedReports, totalInputTokens, totalOutputTokens, totalCost);
    }

    private String buildReductionPrompt(ProjectAuditData auditData, int roundNumber, int groupNumber, int totalGroups, int totalBatchCount) {
        return buildReductionInstructionPrompt(roundNumber, groupNumber, totalGroups, totalBatchCount)
                + "\n\n"
                + buildCompactRepositorySnapshot(auditData)
                + "\n\n"
                + "Consolidate overlapping findings only when they are clearly the same root cause.\n"
                + "Preserve distinct bugs, even when they are lower severity or adjacent in the same area.\n"
                + "Keep `Confirmed Findings` strict and move weaker items into `Additional Risks / Inferences`.\n"
                + "Carry forward compact findings only: one strong evidence point and one short fix direction per finding.\n";
    }

    private String buildBatchInstructionPrompt(int batchNumber, int totalBatches) {
        return """
                You are performing a batch-level project analysis.
                Batch %d of %d.

                Goal:
                - Find every concrete, high-confidence defect supported by the supplied files.
                - Prefer bugs, failure modes, security issues, data integrity problems, configuration mistakes, missing validation, missing authorization, bad error handling, migration risks, and architectural breakage.
                - Review the entire batch, not just the most severe issues.

                Output:
                1. A very short batch summary.
                2. A Markdown table titled "Findings" with columns: Severity | Location | What Breaks | Evidence | Fix.
                3. A short "Secondary Notes" section for inferences or missing context.
                4. `Score: <number> - <brief explanation>`

                Rules:
                - Include all distinct concrete bugs you find in this batch. Do not stop at a preferred number.
                - Use severity values: Critical, High, Medium, Low.
                - Keep duplicate symptoms merged only if they are clearly the same root cause.
                - Do not include style, naming, or formatting-only comments.
                - If an issue depends on multiple supplied files, cite all relevant locations together.
                - If no confirmed bug exists, say so explicitly and place uncertain items in Secondary Notes.

                Keep the batch report dense, specific, and bug-oriented.
                """.formatted(batchNumber, totalBatches);
    }

    private String buildReductionInstructionPrompt(int roundNumber, int groupNumber, int totalGroups, int totalBatchCount) {
        return """
                You are consolidating batch-level project analyses into a smaller set of repository-level findings.
                Reduction round %d.
                Group %d of %d, built from %d analysis reports.

                Goal:
                - Merge only true duplicates.
                - Preserve every distinct concrete bug and keep the strongest available evidence and file references.
                - Do not throw away lower-severity findings just because higher-severity findings exist.

                Output:
                1. A short consolidation summary.
                2. A Markdown table titled "Findings" with columns: Severity | Location | What Breaks | Evidence | Fix.
                3. A short "Secondary Notes" section for inferences or caveats.
                4. `Score: <number> - <brief explanation>`

                Rules:
                - Keep all distinct confirmed findings.
                - Deduplicate only if two findings clearly describe the same underlying defect.
                - Preserve severity and specific file evidence.
                - Do not rewrite the result into a generic summary.
                - Keep the strongest findings as concrete table rows and move weaker or partially supported items into notes or risks.
                - Keep each finding compact: `What Breaks`, `Evidence`, and `Fix` should each be one short sentence.
                - Prefer one representative example for repeated variants of the same root cause.

                Keep the consolidation compact but loss-minimizing and ready for final synthesis.
                """.formatted(roundNumber, groupNumber, totalGroups, totalBatchCount);
    }

    private String buildReductionInput(List<String> batchReports, int startBatchNumber, int endBatchNumber) {
        StringBuilder sb = new StringBuilder();
        sb.append("Batch reports from ").append(startBatchNumber).append(" to ").append(endBatchNumber).append("\n");
        sb.append("----------------------------------------\n");

        for (int i = 0; i < batchReports.size(); i++) {
            sb.append("## Batch ").append(startBatchNumber + i).append("\n");
            sb.append(batchReports.get(i)).append("\n\n");
        }

        return sb.toString();
    }

    private String buildCompactRepositorySnapshot(ProjectAuditData auditData) {
        StringBuilder sb = new StringBuilder();
        sb.append("Repository Snapshot\n");
        sb.append("-------------------\n");
        sb.append("Repository: ").append(nullSafe(auditData.getRepoFullName())).append("\n");
        sb.append("Default Branch: ").append(nullSafe(auditData.getDefaultBranch())).append("\n");
        sb.append("Available Branches: ").append(joinLimited(auditData.getBranches(), 20)).append("\n");

        if (auditData.getMetrics() != null) {
            sb.append("Total Files: ").append(auditData.getMetrics().getTotalFiles()).append("\n");
            sb.append("Total Directories: ").append(auditData.getMetrics().getTotalDirectories()).append("\n");
            sb.append("Estimated LOC: ").append(auditData.getMetrics().getEstimatedLinesOfCode()).append("\n");
            sb.append("Detected Technologies: ").append(joinLimited(auditData.getMetrics().getDetectedTechnologies(), 8)).append("\n");
            sb.append("Detected Frameworks: ").append(joinLimited(auditData.getMetrics().getDetectedFrameworks(), 8)).append("\n");
            sb.append("Files by Top Directory: ").append(formatMap(auditData.getMetrics().getFilesByDirectory(), 8)).append("\n");
        }

        return sb.toString();
    }

    private String buildDetailedRepositorySnapshot(ProjectAuditData auditData) {
        StringBuilder sb = new StringBuilder();
        sb.append("Repository Snapshot\n");
        sb.append("-------------------\n");
        sb.append("Repository: ").append(nullSafe(auditData.getRepoFullName())).append("\n");
        sb.append("Default Branch: ").append(nullSafe(auditData.getDefaultBranch())).append("\n");
        sb.append("Available Branches: ").append(joinLimited(auditData.getBranches(), 20)).append("\n");

        if (auditData.getMetrics() != null) {
            sb.append("Total Files: ").append(auditData.getMetrics().getTotalFiles()).append("\n");
            sb.append("Total Directories: ").append(auditData.getMetrics().getTotalDirectories()).append("\n");
            sb.append("Estimated LOC: ").append(auditData.getMetrics().getEstimatedLinesOfCode()).append("\n");
            sb.append("Detected Technologies: ").append(joinLimited(auditData.getMetrics().getDetectedTechnologies(), 8)).append("\n");
            sb.append("Detected Frameworks: ").append(joinLimited(auditData.getMetrics().getDetectedFrameworks(), 8)).append("\n");
            sb.append("Files by Extension: ").append(formatMap(auditData.getMetrics().getFilesByExtension(), 8)).append("\n");
            sb.append("Files by Top Directory: ").append(formatMap(auditData.getMetrics().getFilesByDirectory(), 8)).append("\n");
        }

        if (auditData.getPomXml() != null && !auditData.getPomXml().isBlank()) {
            sb.append("\nPOM.XML\n").append(truncate(auditData.getPomXml(), 4_000)).append("\n");
        }

        if (auditData.getBuildGradle() != null && !auditData.getBuildGradle().isBlank()) {
            sb.append("\nBUILD.GRADLE\n").append(truncate(auditData.getBuildGradle(), 4_000)).append("\n");
        }

        if (auditData.getPackageJson() != null && !auditData.getPackageJson().isBlank()) {
            sb.append("\nPACKAGE.JSON\n").append(truncate(auditData.getPackageJson(), 4_000)).append("\n");
        }

        if (auditData.getConfigFiles() != null && !auditData.getConfigFiles().isEmpty()) {
            sb.append("\nConfiguration Files:\n");
            for (int i = 0; i < Math.min(auditData.getConfigFiles().size(), 6); i++) {
                ProjectAuditData.ConfigFile configFile = auditData.getConfigFiles().get(i);
                sb.append("- ").append(configFile.getPath()).append("\n");
                sb.append(truncate(configFile.getContent(), 2_500)).append("\n");
            }
        }

        if (auditData.getProjectTree() != null && !auditData.getProjectTree().isBlank()) {
            sb.append("\nProject Tree:\n");
            sb.append(truncate(auditData.getProjectTree(), 8_000)).append("\n");
        }

        return sb.toString();
    }

    private String buildSynthesisInput(ProjectAuditData auditData, List<String> reports, boolean useCompactSnapshot) {
        StringBuilder sb = new StringBuilder();
        if (useCompactSnapshot || reports.size() > ReviewConstants.PROJECT_ANALYSIS_MAX_REDUCTION_BATCHES) {
            sb.append(buildCompactRepositorySnapshot(auditData));
        } else {
            sb.append(buildDetailedRepositorySnapshot(auditData));
        }
        sb.append("\n\nCONSOLIDATED ANALYSES\n");
        sb.append("--------------\n");

        for (int i = 0; i < reports.size(); i++) {
            sb.append("## Report ").append(i + 1).append(" / ").append(reports.size()).append("\n");
            sb.append(reports.get(i)).append("\n\n");
        }

        return sb.toString();
    }

    private int estimateSynthesisPayloadChars(ProjectAuditData auditData, int batchCount, List<String> reports, boolean useCompactSnapshot) {
        boolean largeRepoMode = useCompactSnapshot || reports.size() > ReviewConstants.PROJECT_ANALYSIS_MAX_REDUCTION_GROUP_SIZE;
        return buildSynthesisPrompt(auditData, batchCount, reports.size(), largeRepoMode).length()
                + buildSynthesisInput(auditData, reports, useCompactSnapshot).length();
    }

    private String formatReductionReport(int roundNumber, int groupNumber, int totalGroups, int startBatchNumber, int endBatchNumber, String content) {
        StringBuilder sb = new StringBuilder();
        sb.append("Reduction round ").append(roundNumber).append(", group ").append(groupNumber).append(" / ").append(totalGroups).append(" (reports ");
        sb.append(startBatchNumber).append("-").append(endBatchNumber).append(")\n");
        sb.append(content == null || content.isBlank() ? "No findings returned." : content.trim());
        return sb.toString();
    }

    private String formatBatchReport(AnalysisBatch batch, int batchNumber, String content) {
        StringBuilder sb = new StringBuilder();
        sb.append("Batch ").append(batchNumber).append(" Scope: ");
        sb.append(joinLimited(batch.filePaths(), 12)).append("\n");
        sb.append(content == null || content.isBlank() ? "No findings returned." : content.trim());
        return sb.toString();
    }

    private String formatFileForAnalysis(FileData file) {
        String[] lines = file.getContent().split("\n", -1);
        StringBuilder sb = new StringBuilder();
        sb.append("File: ").append(file.getPath()).append("\n```\n");

        for (int i = 0; i < lines.length; i++) {
            sb.append(String.format("%4d | %s\n", i + 1, lines[i]));
        }

        sb.append("```");
        return sb.toString();
    }

    private String joinLimited(List<String> values, int limit) {
        if (values == null || values.isEmpty()) {
            return "None";
        }
        return values.stream()
                .filter(Objects::nonNull)
                .limit(limit)
                .collect(Collectors.joining(", "));
    }

    private String formatMap(Map<?, ?> map, int limit) {
        if (map == null || map.isEmpty()) {
            return "None";
        }

        return map.entrySet().stream()
                .limit(limit)
                .map(entry -> entry.getKey() + "=" + entry.getValue())
                .collect(Collectors.joining(", "));
    }

    private String truncate(String value, int maxChars) {
        if (value == null) {
            return "";
        }
        if (value.length() <= maxChars) {
            return value;
        }
        return value.substring(0, maxChars) + "\n... (truncated)";
    }

    private String nullSafe(String value) {
        return value == null || value.isBlank() ? "unknown" : value;
    }

    private int estimateFileChars(FileData file) {
        return (file.getPath().length() + file.getContent().length()) + 80;
    }

    private int estimateInputTokens(String systemPrompt, List<String> payloads) {
        int totalChars = systemPrompt.length();
        for (String payload : payloads) {
            totalChars += payload.length();
        }
        return Math.max(1, totalChars / 4);
    }

    private int extractRateFromContent(String content) {
        return ReviewScoreExtractor.extractScore(content);
    }

    private String appendCostInfo(String content, int totalTokens, BigDecimal cost) {
        if (content == null) {
            content = "";
        }

        return content + "\n\n---\n\n**Estimated Cost**\n\n" +
                "Tokens: " + String.format("%,d", totalTokens) + " , Total: $" +
                String.format("%.3f", cost) + " USD";
    }

    private void updateFeedbackAsCompleted(Long feedbackId, String comment, int rate, BigDecimal cost, String branch) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        feedback.setComment(comment);
        feedback.setRate(rate);
        feedback.setCost(cost);
        feedback.setStatus(com.review.reviewservice.dto.FeedbackStatus.COMPLETED);
        if (branch != null) {
            feedback.setBranch(branch);
        }
        feedbackRepository.save(feedback);
    }

    public void updateFeedbackAsFailed(Long feedbackId, String errorMessage) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new IllegalArgumentException("Feedback not found: " + feedbackId));

        feedback.setComment(errorMessage);
        feedback.setStatus(com.review.reviewservice.dto.FeedbackStatus.FAILED);
        feedbackRepository.save(feedback);
    }

    private void sendWsUpdate(String username, Map<String, Object> payload) {
        try {
            messagingTemplate.convertAndSend("/topic/feedback/" + username, payload);
        } catch (Exception e) {
            log.warn("Failed to send WebSocket update: {}", e.getMessage());
        }
    }

    private record AnalysisBatch(int index, List<FileData> files) {
        List<String> filePaths() {
            return files.stream()
                    .map(FileData::getPath)
                    .filter(Objects::nonNull)
                    .toList();
        }
    }

    private record AnalysisRunResult(
            String content,
            int inputTokens,
            int outputTokens,
            BigDecimal cost,
            boolean truncated
    ) {}

    private record ReductionResult(
            List<String> reports,
            int inputTokens,
            int outputTokens,
            BigDecimal cost
    ) {}

    private record SynthesisPreparation(
            List<String> reports,
            boolean useCompactSnapshot,
            boolean largeRepoMode,
            int inputTokens,
            int outputTokens,
            BigDecimal cost
    ) {}

    private record SpecialistPassResult(
            List<String> reports,
            int inputTokens,
            int outputTokens,
            BigDecimal cost
    ) {}

    private enum SpecialistPass {
        SECURITY_CONFIG_BUILD("Security / Config / Build"),
        RUNTIME_PERSISTENCE_UNREACHABLE("Runtime / Persistence / Unreachable");

        private final String label;

        SpecialistPass(String label) {
            this.label = label;
        }

        String label() {
            return label;
        }
    }
}
