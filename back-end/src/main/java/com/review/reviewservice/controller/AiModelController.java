package com.review.reviewservice.controller;

import com.review.reviewservice.dto.ai.AiModelDto;
import com.review.reviewservice.service.ai.AiModelService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/ai")
public class AiModelController {

    private final AiModelService aiModelService;

    public AiModelController(AiModelService aiModelService) {
        this.aiModelService = aiModelService;
    }

    @GetMapping("models")
    public ResponseEntity<Map<String, Object>> getAllAiModels() {
        List<AiModelDto> models = aiModelService.getAllAiModels();
        return ResponseEntity.ok(Map.of(
                "aiModels", models,
                "total", models.size()
        ));
    }


    @PostMapping("models")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<AiModelDto> addAiModel(@RequestBody AiModelDto dto) {
        AiModelDto created = aiModelService.addAiModel(dto.ai(), dto.model(), dto.label());
        return ResponseEntity.ok(created);
    }

    @DeleteMapping("models/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<Void> deleteAiModel(@PathVariable Long id) {
        aiModelService.deleteAiModel(id);
        return ResponseEntity.noContent().build();
    }
}