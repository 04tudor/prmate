package com.review.reviewservice.service;

import com.review.reviewservice.dto.SaveApiKeyRequest;
import com.review.reviewservice.dto.UserApiKeyDto;
import com.review.reviewservice.exceptions.CodeReviewServiceException;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.UserApiKey;
import com.review.reviewservice.model.entity.UserApiKey.AiProvider;
import com.review.reviewservice.model.repository.UserApiKeyRepository;
import com.review.reviewservice.model.repository.UserRepository;
import com.review.reviewservice.security.AesEncryptionUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.SecretKey;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
public class UserApiKeyService {

    private final UserApiKeyRepository apiKeyRepository;
    private final UserRepository userRepository;
    private final SecretKey secretKey;

    @Autowired
    public UserApiKeyService(UserApiKeyRepository apiKeyRepository, UserRepository userRepository, @Value("${encryption.api-key}") String encryptionKey) {
        this.apiKeyRepository = apiKeyRepository;
        this.userRepository = userRepository;
        try {
            this.secretKey = AesEncryptionUtil.getSecretKey(encryptionKey);
        } catch (Exception e) {
            throw new IllegalStateException("Invalid or missing encryption key for API key encryption. Please set 'encryption.api-key' as a valid base64-encoded AES key.", e);
        }
    }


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
        String encryptedApiKey;
        try {
            encryptedApiKey = AesEncryptionUtil.encrypt(request.apiKey(), secretKey);
        } catch (Exception e) {
            log.error("Failed to encrypt API key", e);
            throw new CodeReviewServiceException("Failed to encrypt API key");
        }
        UserApiKey apiKey;
        if (existing.isPresent()) {
            apiKey = existing.get();
            apiKey.setApiKey(encryptedApiKey);
            apiKey.setActive(true);
            log.info("Updated API key for user {} and provider {}", user.getUsername(), request.provider());
        } else {
            apiKey = UserApiKey.builder()
                    .user(user)
                    .provider(request.provider())
                    .apiKey(encryptedApiKey)
                    .active(true)
                    .build();
            log.info("Created new API key for user {} and provider {}", user.getUsername(), request.provider());
        }
        apiKey = apiKeyRepository.save(apiKey);
        return new UserApiKeyDto(
                apiKey.getId(),
                apiKey.getProvider(),
                null, // Do not expose API key in DTO
                apiKey.isActive()
        );
    }

    @Transactional(readOnly = true)
    public List<UserApiKeyDto> getUserApiKeys(User user) {
        return user.getApiKeys().stream()
                .map(key -> new UserApiKeyDto(
                        key.getId(),
                        key.getProvider(),
                        null, // Do not expose API key in DTO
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
        String encrypted = apiKeyRepository.findByUserAndProviderAndActiveTrue(user, provider)
                .map(UserApiKey::getApiKey)
                .orElseThrow(() -> new CodeReviewServiceException(
                        "No active API key found for provider: " + provider +
                                ". Please configure your API key in settings."
                ));
        try {
            return AesEncryptionUtil.decrypt(encrypted, secretKey);
        } catch (Exception e) {
            log.error("Failed to decrypt API key", e);
            throw new CodeReviewServiceException("Failed to decrypt API key");
        }
    }

    @Transactional(readOnly = true)
    public Optional<String> getApiKeyOptional(User user, AiProvider provider) {
        return apiKeyRepository.findByUserAndProviderAndActiveTrue(user, provider)
                .map(UserApiKey::getApiKey)
                .flatMap(encrypted -> {
                    try {
                        return Optional.of(AesEncryptionUtil.decrypt(encrypted, secretKey));
                    } catch (Exception e) {
                        log.error("Failed to decrypt API key", e);
                        return Optional.empty();
                    }
                });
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