package com.review.reviewservice.service.ai;

import com.review.reviewservice.dto.ai.CreatePromptRequest;
import com.review.reviewservice.dto.ai.UpdatePromptRequest;
import com.review.reviewservice.model.entity.AiPrompt;
import com.review.reviewservice.model.repository.AiPromptRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

@Slf4j
@Service
public class AiPromptService {
    private final AiPromptRepository promptRepository;

    private static final Set<String> VALID_PROMPT_KEYS = Set.of(
            "chat_system_prompt",
            "review_prompt",
            "review_system_prompt",
            "review_aspects_prompt",
            "review_score_prompt",
            "review_inline_comments_prompt",
            "project_analysis_prompt",
            "project_audit_prompt"
    );

    @Autowired
    public AiPromptService(AiPromptRepository promptRepository) {
        this.promptRepository = promptRepository;
    }

    public String getPromptTemplate(String promptKey, String defaultPrompt) {
        return promptRepository.findByPromptKeyAndIsActiveTrue(promptKey)
                .map(AiPrompt::getPromptTemplate)
                .orElse(defaultPrompt);
    }

    public List<AiPrompt> getAllPrompts() {
        return promptRepository.findAll();
    }

    public List<AiPrompt> getPromptsByKey(String promptKey) {
        return promptRepository.findByPromptKeyOrderByCreatedAtDesc(promptKey);
    }

    public AiPrompt getPromptById(Long id) {
        return promptRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Prompt not found with id: " + id));
    }

    @Transactional
    public AiPrompt createPrompt(CreatePromptRequest request) {
        if (!isValidPromptKey(request.promptKey())) {
            throw new IllegalArgumentException(
                    "Invalid prompt key: " + request.promptKey() +
                            ". Allowed values: " + VALID_PROMPT_KEYS
            );
        }

        AiPrompt prompt = new AiPrompt();
        prompt.setPromptKey(request.promptKey());
        prompt.setPromptTemplate(request.promptTemplate());
        prompt.setDescription(request.description());

        boolean hasActivePrompt = promptRepository.existsByPromptKeyAndIsActiveTrue(request.promptKey());
        prompt.setIsActive(request.isActive() != null ? request.isActive() : !hasActivePrompt);

        if (prompt.getIsActive()) {
            promptRepository.deactivateAllByPromptKey(request.promptKey());
        }

        AiPrompt saved = promptRepository.save(prompt);
        log.info("Created new prompt with id: {} for key: {}", saved.getId(), saved.getPromptKey());
        return saved;
    }

    @Transactional
    public AiPrompt updatePrompt(Long id, UpdatePromptRequest request) {
        AiPrompt prompt = promptRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Prompt not found with id: " + id));

        prompt.setPromptTemplate(request.promptTemplate());

        if (request.description() != null && !request.description().isBlank()) {
            prompt.setDescription(request.description());
        }

        if (request.isActive() != null) {
            if (request.isActive() && !prompt.getIsActive()) {
                promptRepository.deactivateAllByPromptKey(prompt.getPromptKey());
                prompt.setIsActive(true);
            } else if (!request.isActive()) {

                long activeCount = promptRepository.findByPromptKeyOrderByCreatedAtDesc(prompt.getPromptKey())
                        .stream()
                        .filter(p -> !p.getId().equals(id) && p.getIsActive())
                        .count();

                if (activeCount == 0) {
                    throw new IllegalStateException(
                            "Cannot deactivate the last active prompt for key: " + prompt.getPromptKey() +
                                    ". At least one active prompt must remain."
                    );
                }
                prompt.setIsActive(false);
            }
        }

        AiPrompt saved = promptRepository.save(prompt);
        log.info("Updated prompt with id: {}", saved.getId());
        return saved;
    }

    @Transactional
    public AiPrompt activatePrompt(Long id) {
        AiPrompt prompt = promptRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Prompt not found with id: " + id));

        promptRepository.deactivateAllByPromptKey(prompt.getPromptKey());
        prompt.setIsActive(true);

        AiPrompt saved = promptRepository.save(prompt);
        log.info("Activated prompt with id: {} for key: {}", saved.getId(), saved.getPromptKey());
        return saved;
    }

    @Transactional
    public void deletePrompt(Long id) {
        AiPrompt prompt = promptRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Prompt not found with id: " + id));

        if (prompt.getIsActive()) {
            List<AiPrompt> allForKey = promptRepository.findByPromptKeyOrderByCreatedAtDesc(prompt.getPromptKey());
            if (allForKey.size() == 1) {
                throw new IllegalStateException(
                        "Cannot delete the last prompt for key: " + prompt.getPromptKey() +
                                ". At least one prompt must exist."
                );
            }

            AiPrompt nextActive = allForKey.stream()
                    .filter(p -> !p.getId().equals(id))
                    .findFirst()
                    .orElseThrow(() -> new IllegalStateException("No other prompt found to activate"));

            nextActive.setIsActive(true);
            promptRepository.save(nextActive);
            log.info("Activated replacement prompt id: {} after deletion", nextActive.getId());
        }

        promptRepository.deleteById(id);
        log.info("Deleted prompt with id: {}", id);
    }

    private boolean isValidPromptKey(String promptKey) {
        if (promptKey == null || promptKey.trim().isEmpty()) {
            return false;
        }
        return VALID_PROMPT_KEYS.contains(promptKey);
    }
}