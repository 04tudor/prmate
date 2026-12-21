package com.review.reviewservice.service;


import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.RepositoryPermissionDto;
import com.review.reviewservice.exceptions.BitbucketPermissionsUnavailableException;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.RepositoryEntity;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.RepositoryRepository;
import com.review.reviewservice.service.scm.SourceControlService;
import com.review.reviewservice.service.scm.SourceControlServiceRouter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
@Slf4j
@Service
@RequiredArgsConstructor
public class RepositorySyncService {

    private final RepositoryRepository repositoryRepository;
    private final SourceControlServiceRouter sourceControlServiceRouter;
    private final AiModelRepository aiModelRepository;


    @Transactional
    public void fullSync(User user) {
        fullSync(user, SourceControlServiceRouter.BITBUCKET);
    }

    @Transactional
    public void fullSync(User user, String registrationId) {

        String username = user.getUsername();
        SourceControlService sourceControlService = sourceControlServiceRouter.resolve(registrationId);

        List<RepositoryPermissionDto> bitbucketRepos;
        try {
            bitbucketRepos = sourceControlService.getUserRepositoryPermissions(username);
        } catch (BitbucketPermissionsUnavailableException e) {
            log.warn("Skipping repository sync for user {} because Bitbucket permissions are unavailable: {}", username, e.getMessage());
            return;
        }

        Set<String> bitbucketFullNames = bitbucketRepos.stream()
                .map(RepositoryPermissionDto::fullName)
                .collect(Collectors.toSet());

        List<RepositoryEntity> localRepos = repositoryRepository.findAllByUser(user);

        localRepos.stream()
                .filter(r -> !bitbucketFullNames.contains(r.getFullName()))
                .forEach(repositoryRepository::delete);

        AiModel defaultModel = aiModelRepository
                .findByAiIgnoreCaseAndModelIgnoreCase(
                        StringConstants.DEFAULT_REPOSITORY_AI_NAME,
                        StringConstants.DEFAULT_REPOSITORY_AI_MODEL
                )
                .orElseThrow(() -> new IllegalStateException(
                        String.format(StringConstants.DEFAULT_AI_MODEL_NOT_FOUND+
                                StringConstants.DEFAULT_REPOSITORY_AI_NAME+
                                StringConstants.DEFAULT_REPOSITORY_AI_MODEL)
                ));

        for (RepositoryPermissionDto repoDto : bitbucketRepos) {

            RepositoryEntity repo = repositoryRepository
                    .findByFullNameAndUser(repoDto.fullName(), user)
                    .orElseGet(() -> {
                        RepositoryEntity r = new RepositoryEntity();
                        r.setFullName(repoDto.fullName());
                        r.setUuid(repoDto.uuid());
                        r.setName(repoDto.name());
                        r.setUser(user);
                        r.setAiModel(defaultModel);
                        r.setReviewAspects(StringConstants.DEFAULT_ASPECTS);
                        r.setReviewEnabled(true);
                        r.setInlineCommentsEnabled(true);
                        return r;
                    });

            repo.setPermission(repoDto.permission());
            repo.setLastSyncedAt(LocalDateTime.now());

            repositoryRepository.save(repo);
        }
    }

    @Transactional
    public void initialSync(User user) {
        initialSync(user, SourceControlServiceRouter.BITBUCKET);
    }

    @Transactional
    public void initialSync(User user, String registrationId) {
        fullSync(user, registrationId);
    }
}
