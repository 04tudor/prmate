package com.review.reviewservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.Role;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.RoleRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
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
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.client.RestTemplate;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;


import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
@Service
@Slf4j
public class CustomOAuth2UserService
        implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {
    private static final String SESSION_AUTH_EVENT = "AUTH_EVENT";
    private static final String SESSION_AUTH_METHOD = "AUTH_METHOD";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final EmailFetcherService emailFetcherService;
    private final AiModelRepository aiModelRepository;


    public CustomOAuth2UserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            EmailFetcherService emailFetcherService,
            AiModelRepository aiModelRepository) {

        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.emailFetcherService = emailFetcherService;
        this.aiModelRepository = aiModelRepository;
    }

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest)
            throws OAuth2AuthenticationException {

        OAuth2User oauthUser =
                new DefaultOAuth2UserService().loadUser(userRequest);

        final String registrationId = userRequest.getClientRegistration().getRegistrationId();
        final String username;
        final String email;
        final String uuid;
        final String name;
        final String avatarUrl;
        final String usernameAttributeKey;

        if ("bitbucket-login".equals(registrationId)) {
            username = oauthUser.getAttribute("username");
            email = emailFetcherService.fetchPrimaryEmail(userRequest.getAccessToken().getTokenValue());
            uuid = oauthUser.getAttribute("uuid");
            name = oauthUser.getAttribute("display_name");
            avatarUrl = extractAvatarUrl(oauthUser);
            usernameAttributeKey = "username";
        } else if ("github-login".equals(registrationId)) {
            username = oauthUser.getAttribute("login");
            Object idObj = oauthUser.getAttribute("id");
            uuid = idObj != null ? String.valueOf(idObj) : null;
            name = oauthUser.getAttribute("name");
            avatarUrl = oauthUser.getAttribute("avatar_url");
            usernameAttributeKey = "login";

            String githubEmail = oauthUser.getAttribute("email");

            if (githubEmail == null || githubEmail.isEmpty()) {
                githubEmail = fetchGithubPrimaryEmail(
                        userRequest.getAccessToken().getTokenValue()
                );
            }

            if (githubEmail == null || githubEmail.isEmpty()) {
                githubEmail = username + "@github.local";
                log.warn("Could not fetch GitHub email for {}, using fallback", username);
            }

            email = githubEmail;
        }else {
            throw new OAuth2AuthenticationException("Unsupported OAuth2 provider: " + registrationId);
        }

        if (username == null) {
            throw new OAuth2AuthenticationException(
                    "Username not found in OAuth2 response");
        }

        User appUser = null;
        if ("bitbucket-login".equals(registrationId)) {
            if (uuid != null) {
                appUser = userRepository.findByBitbucketUuid(uuid).orElse(null);
            }
        } else if ("github-login".equals(registrationId)) {
            if (uuid != null) {
                appUser = userRepository.findByGithubUuid(uuid).orElse(null);
            }
        }
        final boolean isSignUp = appUser == null;
        if (isSignUp) {
            log.info("User not found by provider UUID. Creating new user: {}", username);
            appUser = createNewUser(
                username, email, uuid, name, avatarUrl, registrationId
            );
        } else {
            log.info("User found by provider UUID: username={}, githubUuid={}, bitbucketUuid={}", appUser.getUsername(), appUser.getGithubUuid(), appUser.getBitbucketUuid());
        }

        boolean updated = false;
        if ("bitbucket-login".equals(registrationId) && (appUser.getBitbucketUuid() == null || appUser.getBitbucketUuid().isEmpty())) {
            appUser.setBitbucketUuid(uuid);
            updated = true;
        } else if ("github-login".equals(registrationId) && (appUser.getGithubUuid() == null || appUser.getGithubUuid().isEmpty())) {
            appUser.setGithubUuid(uuid);
            updated = true;
        }
        if (updated) {
            userRepository.save(appUser);
        }
        markAuthEventInSession(isSignUp ? "sign_up" : "login", toTrackingMethod(registrationId));

        return buildOAuth2User(appUser, oauthUser.getAttributes(), usernameAttributeKey);
    }

    private void markAuthEventInSession(String authEvent, String method) {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (!(attrs instanceof ServletRequestAttributes servletAttrs)) {
            return;
        }
        HttpServletRequest request = servletAttrs.getRequest();
        if (request == null) {
            return;
        }
        HttpSession session = request.getSession(false);
        if (session == null) {
            session = request.getSession(true);
        }
        session.setAttribute(SESSION_AUTH_EVENT, authEvent);
        session.setAttribute(SESSION_AUTH_METHOD, method);
    }

    private String toTrackingMethod(String registrationId) {
        if ("bitbucket-login".equals(registrationId)) {
            return "Bitbucket";
        }
        if ("github-login".equals(registrationId)) {
            return "GitHub";
        }
        return "Unknown";
    }

    public OAuth2User buildOAuth2User(
            User appUser,
            Map<String, Object> attributes,
            String usernameAttributeKey) {

        Set<GrantedAuthority> authorities =
                appUser.getRoles().stream()
                        .map(r -> new SimpleGrantedAuthority(r.getName()))
                        .collect(Collectors.toSet());

        return new DefaultOAuth2User(authorities, attributes, usernameAttributeKey);
    }

    private User createNewUser(
            String username,
            String email,
            String uuid,
            String name,
            String avatarUrl,
            String registrationId) {
        log.info("Creating new user: username={}, email={}, uuid={}, name={}, avatarUrl={}, registrationId={}", username, email, uuid, name, avatarUrl, registrationId);

        Role defaultRole = roleRepository.findByName("ROLE_USER")
                .orElseThrow(() ->
                        new IllegalStateException("ROLE_USER not found"));

        AiModel defaultAiModel = aiModelRepository.findById(6L)
                .orElseThrow(() ->
                        new IllegalStateException("Default AiModel not found"));

        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setName(name);
        user.setAvatar(avatarUrl);
        user.setEnabled(true);
        user.getRoles().add(defaultRole);
        user.setPreferredAiModel(defaultAiModel);
        if (uuid != null) {
            if ("github-login".equals(registrationId)) {
                user.setGithubUuid(uuid);
            } else if ("bitbucket-login".equals(registrationId)) {
                user.setBitbucketUuid(uuid);
            }
        }
        userRepository.save(user);

        return user;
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

    private String fetchGithubPrimaryEmail(String accessToken) {
        try {
            RestTemplate restTemplate = new RestTemplate();
            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(accessToken);
            headers.set("X-GitHub-Api-Version", "2022-11-28");
            headers.setAccept(List.of(MediaType.parseMediaType("application/vnd.github+json")));

            HttpEntity<Void> request = new HttpEntity<>(headers);
            ResponseEntity<JsonNode> response = restTemplate.exchange(
                    "https://api.github.com/user/emails",
                    HttpMethod.GET,
                    request,
                    JsonNode.class
            );

            if (response.getBody() != null) {
                for (JsonNode emailNode : response.getBody()) {
                    boolean primary = emailNode.path("primary").asBoolean(false);
                    boolean verified = emailNode.path("verified").asBoolean(false);
                    if (primary && verified) {
                        return emailNode.path("email").asText(null);
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Could not fetch GitHub emails: {}", e.getMessage());
        }
        return null;
    }
}
