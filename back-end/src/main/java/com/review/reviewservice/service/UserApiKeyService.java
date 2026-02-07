package com.review.reviewservice.service;

import com.review.reviewservice.dto.SaveApiKeyRequest;
import com.review.reviewservice.dto.UserApiKeyDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.UserApiKey;
import com.review.reviewservice.model.entity.UserApiKey.AiProvider;
import com.review.reviewservice.model.repository.UserApiKeyRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserApiKeyService {

    private final UserApiKeyRepository apiKeyRepository;
    private final UserRepository userRepository;


    @Transactional
    public UserApiKeyDto saveApiKey(String username, SaveApiKeyRequest request) {
        User user = getUserOrThrow(username);
        return saveApiKey(user, request);
    }

    @Transactional(readOnly = true)
    public List<UserApiKeyDto> getUserApiKeys(String username) {
        User user = getUserOrThrow(username);
        return getUserApiKeys(user);
    }

    @Transactional
    public void deleteApiKey(String username, AiProvider provider) {
        User user = getUserOrThrow(username);
        deleteApiKey(user, provider);
    }


    @Transactional
    public UserApiKeyDto saveApiKey(User user, SaveApiKeyRequest request) {
        Optional<UserApiKey> existing = apiKeyRepository.findByUserAndProvider(user, request.provider());

        UserApiKey apiKey;
        if (existing.isPresent()) {
            apiKey = existing.get();
            apiKey.setApiKey(request.apiKey());
            apiKey.setActive(true);
            log.info("Updated API key for user {} and provider {}", user.getUsername(), request.provider());
        } else {
            apiKey = UserApiKey.builder()
                    .user(user)
                    .provider(request.provider())
                    .apiKey(request.apiKey())
                    .active(true)
                    .build();
            log.info("Created new API key for user {} and provider {}", user.getUsername(), request.provider());
        }

        apiKey = apiKeyRepository.save(apiKey);

        return new UserApiKeyDto(
                apiKey.getId(),
                apiKey.getProvider(),
                apiKey.getApiKey(),
                apiKey.isActive()
        );
    }

    @Transactional(readOnly = true)
    public List<UserApiKeyDto> getUserApiKeys(User user) {
        return user.getApiKeys().stream()
                .map(key -> new UserApiKeyDto(
                        key.getId(),
                        key.getProvider(),
                        key.getApiKey(),
                        key.isActive()
                ))
                .toList();
    }

    @Transactional
    public void deleteApiKey(User user, AiProvider provider) {
        UserApiKey apiKey = apiKeyRepository.findByUserAndProvider(user, provider)
                .orElseThrow(() -> new CodeReviewServiceException("API key not found for provider: " + provider));

        apiKeyRepository.delete(apiKey);
        log.info("Deleted API key for user {} and provider {}", user.getUsername(), provider);
    }

    @Transactional(readOnly = true)
    public String getApiKey(User user, AiProvider provider) {
        return apiKeyRepository.findByUserAndProviderAndActiveTrue(user, provider)
                .map(UserApiKey::getApiKey)
                .orElseThrow(() -> new CodeReviewServiceException(
                        "No active API key found for provider: " + provider +
                                ". Please configure your API key in settings."
                ));
    }

    @Transactional(readOnly = true)
    public Optional<String> getApiKeyOptional(User user, AiProvider provider) {
        return apiKeyRepository.findByUserAndProviderAndActiveTrue(user, provider)
                .map(UserApiKey::getApiKey);
    }

    @Transactional(readOnly = true)
    public String getApiKeyByUsername(String username, AiProvider provider) {
        User user = getUserOrThrow(username);
        return getApiKey(user, provider);
    }

    @Transactional(readOnly = true)
    public Optional<String> getApiKeyByUsernameOptional(String username, AiProvider provider) {
        return userRepository.findByUsername(username)
                .flatMap(user -> getApiKeyOptional(user, provider));
    }

    private User getUserOrThrow(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new CodeReviewServiceException(
                        "User not found: " + username));
    }
}