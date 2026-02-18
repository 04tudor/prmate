package com.review.reviewservice.controller;

import com.review.reviewservice.dto.ai.CreatePromptRequest;
import com.review.reviewservice.dto.ai.UpdatePromptRequest;
import com.review.reviewservice.model.entity.AiPrompt;
import com.review.reviewservice.service.ai.AiPromptService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin/prompts")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class AiPromptController {

    private final AiPromptService promptService;

    @Autowired
    public AiPromptController(AiPromptService promptService) {
        this.promptService = promptService;
    }


    @GetMapping
    public ResponseEntity<List<AiPrompt>> getAllPrompts() {
        return ResponseEntity.ok(promptService.getAllPrompts());
    }


    @GetMapping("/by-key/{promptKey}")
    public ResponseEntity<List<AiPrompt>> getPromptsByKey(@PathVariable String promptKey) {
        return ResponseEntity.ok(promptService.getPromptsByKey(promptKey));
    }


    @GetMapping("/{id}")
    public ResponseEntity<AiPrompt> getPromptById(@PathVariable Long id) {
        return ResponseEntity.ok(promptService.getPromptById(id));
    }


    @PostMapping
    public ResponseEntity<AiPrompt> createPrompt(@Valid @RequestBody CreatePromptRequest request) {
        return ResponseEntity.ok(promptService.createPrompt(request));
    }


    @PutMapping("/{id}")
    public ResponseEntity<AiPrompt> updatePrompt(
            @PathVariable Long id,
            @Valid @RequestBody UpdatePromptRequest request) {
        return ResponseEntity.ok(promptService.updatePrompt(id, request));
    }


    @PatchMapping("/{id}/activate")
    public ResponseEntity<AiPrompt> activatePrompt(@PathVariable Long id) {
        return ResponseEntity.ok(promptService.activatePrompt(id));
    }


    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePrompt(@PathVariable Long id) {
        promptService.deletePrompt(id);
        return ResponseEntity.noContent().build();
    }
}