package com.review.reviewservice.service.ai;

import com.review.reviewservice.dto.ai.AiModelDto;
import com.review.reviewservice.mapper.AiModelMapper;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.repository.AiModelRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiModelService {

    private final AiModelRepository aiModelRepository;
    private final AiModelMapper aiModelMapper;


    public List<AiModelDto> getAllAiModels() {
        return aiModelRepository.findAllByOrderByAiAsc()
                .stream()
                .map(m -> new AiModelDto(m.getId(), m.getAi(), m.getModel(), m.getLabel()))
                .toList();
    }


    public AiModelDto addAiModel(String ai, String model, String label) {
        if (aiModelRepository.findByAiIgnoreCaseAndModelIgnoreCase(ai, model).isPresent()) {
            throw new IllegalArgumentException("AI model already exists: " + ai + " - " + model);
        }
        AiModelDto dto = new AiModelDto(null, ai, model, label);
        AiModel entity = aiModelMapper.toEntity(dto);
        AiModel saved = aiModelRepository.save(entity);
        log.info("Added new AI model: {} - {}", ai, model);
        return aiModelMapper.toDto(saved);
    }


    public void deleteAiModel(Long id) {
        if (!aiModelRepository.existsById(id)) {
            throw new RuntimeException("AI model not found with id: " + id);
        }
        aiModelRepository.deleteById(id);
        log.info("Deleted AI model with id {}", id);
    }
}