package com.review.reviewservice.service;

import com.review.reviewservice.exceptions.UserAlreadyExistsException;
import com.review.reviewservice.exceptions.UserNotFoundException;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.Role;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.RoleRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Service pentru autentificare OAuth2, care gestioneaza atat login cat și signup.
 * Utilizeaza EmailFetcherService pentru extragerea email-ului.
 */
@Slf4j
@Service
public class CustomOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final EmailFetcherService emailFetcherService;
    private final AiModelRepository aiModelRepository;

    @Autowired
    public CustomOAuth2UserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            EmailFetcherService emailFetcherService, AiModelRepository aiModelRepository) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.emailFetcherService = emailFetcherService;
        this.aiModelRepository = aiModelRepository;
    }

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauthUser = new DefaultOAuth2UserService().loadUser(userRequest);

        String username = oauthUser.getAttribute("username");
        if (username == null) {
            throw new OAuth2AuthenticationException("Username not found in Bitbucket response");
        }

        String accessToken = userRequest.getAccessToken().getTokenValue();
        LocalDateTime expiresAt = userRequest.getAccessToken().getExpiresAt() != null
                ? LocalDateTime.ofInstant(userRequest.getAccessToken().getExpiresAt(), ZoneOffset.UTC)
                : null;


        return userRepository.findByUsername(username)
                .map(existingUser -> {
                    existingUser.setAccessToken(accessToken);
                    existingUser.setTokenExpiresAt(expiresAt);
                    userRepository.save(existingUser);
                    log.info("Access token updated for existing user: {}", username);
                    return buildOAuth2User(existingUser, oauthUser.getAttributes());
                })
                .orElseGet(() -> createNewUser(oauthUser, userRequest, username, accessToken, expiresAt));
    }
    /**
     * Construiește DefaultOAuth2User cu rolurile stocate în baza de date.
     */
    public OAuth2User buildOAuth2User(User appUser, Map<String,Object> attributes) {
        Set<GrantedAuthority> auth = appUser.getRoles().stream()
                .map(r -> new SimpleGrantedAuthority(r.getName()))
                .collect(Collectors.toSet());
        log.info("Building OAuth2User for username: {}, roles: {}",
                appUser.getUsername(),
                auth.stream().map(GrantedAuthority::getAuthority).toList());
        return new DefaultOAuth2User(auth, attributes, "username");
    }

    /**
     * Creează un utilizator nou, dacă signup, și îi setază email și rolul implicit.
     */
    private OAuth2User createNewUser(OAuth2User oauthUser,
                                     OAuth2UserRequest userRequest,
                                     String username,
                                     String accessToken,
                                     LocalDateTime expiresAt) {
        String email = emailFetcherService.fetchPrimaryEmail(accessToken);

        String uuid = oauthUser.getAttribute("uuid");
        String name = oauthUser.getAttribute("display_name");
        String avatarUrl = extractAvatarUrl(oauthUser);

        Role defaultRole = roleRepository.findByName("ROLE_ADMIN")
                .orElseThrow(() -> new IllegalStateException("ROLE_ADMIN not found"));

        AiModel defaultAiModel = aiModelRepository.findById(1L)
                .orElseThrow(() -> new IllegalStateException("AiModel with id 1 not found"));

        User newUser = new User();
        newUser.setUsername(username);
        newUser.setBitbucketUuid(uuid);
        newUser.setEmail(email);
        newUser.setName(name);
        newUser.setAvatar(avatarUrl);
        newUser.setEnabled(true);
        newUser.getRoles().add(defaultRole);
        newUser.setAiModel(defaultAiModel);

        newUser.setAccessToken(accessToken);
        newUser.setTokenExpiresAt(expiresAt);

        userRepository.save(newUser);
        log.info("New user created with access token: {}", username);

        return buildOAuth2User(newUser, oauthUser.getAttributes());
    }
    private String extractAvatarUrl(OAuth2User oauthUser) {
        Object links = oauthUser.getAttribute("links");
        if (links instanceof Map<?, ?> map) {
            Object avatar = map.get("avatar");
            if (avatar instanceof Map<?, ?> av) {
                return (String) av.get("href");
            }
        }
        return null;
    }
}