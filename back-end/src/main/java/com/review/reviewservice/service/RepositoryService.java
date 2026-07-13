package com.review.reviewservice.service;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.RepositoryConfigDto;
import com.review.reviewservice.dto.RepositoryDto;
import com.review.reviewservice.mapper.RepositoryMapper;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.RepositoryRepository;
import com.review.reviewservice.model.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;


/**
 * Service pentru operațiuni pe repository-uri (configurații AI/review per repo)
 */
@Service
@Transactional(readOnly = true)
public class RepositoryService {

    private final RepositoryRepository repositoryRepository;
    private final UserRepository userRepository;
    private final RepositoryMapper repositoryMapper;
    private final AiModelRepository aiModelRepository;

    public RepositoryService(
            RepositoryRepository repositoryRepository,
            UserRepository userRepository,
            RepositoryMapper repositoryMapper,
            AiModelRepository aiModelRepository) {
        this.repositoryRepository = repositoryRepository;
        this.userRepository = userRepository;
        this.repositoryMapper = repositoryMapper;
        this.aiModelRepository = aiModelRepository;
    }

    public List<RepositoryDto> getAllByUser(String username) {
        User user = getUserByUsername(username);
        return repositoryRepository.findAllByUser(user)
                .stream()
                .map(repositoryMapper::toDto)
                .toList();
    }


    public RepositoryDto getById(Long repoId, String username) {
        User user = getUserByUsername(username);
        RepositoryEntity repo = repositoryRepository.findById(repoId)
                .filter(r -> r.getUser().equals(user))
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.REPOSITORY_NOT_FOUND+repoId));

        return repositoryMapper.toDto(repo);
    }

    public RepositoryDto getByFullName(String fullName, String username) {
        User user = getUserByUsername(username);
        RepositoryEntity repo = repositoryRepository.findByFullNameAndUser(fullName, user)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.REPOSITORY_NOT_FOUND+fullName));

        return repositoryMapper.toDto(repo);
    }

    public RepositoryEntity getRepositoryEntityByFullName(String fullName, String username) {
        User user = getUserByUsername(username);
        return repositoryRepository.findByFullNameAndUser(fullName, user)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.REPOSITORY_NOT_FOUND+fullName));
    }

    public RepositoryEntity getRepositoryEntityById(Long repoId, String username) {
        User user = getUserByUsername(username);
        return repositoryRepository.findById(repoId)
                .filter(r -> r.getUser().equals(user))
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.REPOSITORY_NOT_FOUND + repoId));
    }

    @Transactional
    public RepositoryDto updateConfig(Long repoId, String username, RepositoryConfigDto configDto) {
        User user = getUserByUsername(username);
        RepositoryEntity repo = repositoryRepository.findById(repoId)
                .filter(r -> r.getUser().equals(user))
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.REPOSITORY_NOT_FOUND+repoId));

        applyConfigToRepository(repo, configDto);

        return repositoryMapper.toDto(repositoryRepository.save(repo));
    }

    @Transactional
    public List<RepositoryDto> updateConfigForAll(String username, RepositoryConfigDto configDto) {
        User user = getUserByUsername(username);
        List<RepositoryEntity> repos = repositoryRepository.findAllByUser(user);

        for (RepositoryEntity repo : repos) {
            applyConfigToRepository(repo, configDto);
        }

        List<RepositoryEntity> savedRepos = repositoryRepository.saveAll(repos);
        return savedRepos.stream()
                .map(repositoryMapper::toDto)
                .toList();
    }

    private void applyConfigToRepository(RepositoryEntity repo, RepositoryConfigDto configDto) {
        String requestedAi = configDto.requestedAi();
        String requestedModel = configDto.requestedModel();

        if (requestedAi != null && requestedModel != null) {

            AiModel managedAiModel = aiModelRepository
                    .findByAiIgnoreCaseAndModelIgnoreCase(
                            requestedAi,
                            requestedModel
                    )
                    .orElseGet(() -> {
                        AiModel newModel = new AiModel();
                        newModel.setAi(requestedAi);
                        newModel.setModel(requestedModel);
                        return aiModelRepository.save(newModel);
                    });

            repo.setAiModel(managedAiModel);
        }

        if (configDto.reviewAspects() != null) {
            repo.setReviewAspects(configDto.reviewAspects());
        }

        if (configDto.reviewEnabled() != null) {
            repo.setReviewEnabled(configDto.reviewEnabled());
        }
        if (configDto.pushReviewEnabled() != null) {
            repo.setPushReviewEnabled(configDto.pushReviewEnabled());
        }

        if (configDto.prReviewEnabled() != null) {
            repo.setPrReviewEnabled(configDto.prReviewEnabled());
        }

        if (configDto.inlineCommentsEnabled() != null) {
            repo.setInlineCommentsEnabled(configDto.inlineCommentsEnabled());
        }

        repo.setLastConfigUpdatedAt(LocalDateTime.now());
    }

    private User getUserByUsername(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.USER_NOT_FOUND + username));
    }
}
