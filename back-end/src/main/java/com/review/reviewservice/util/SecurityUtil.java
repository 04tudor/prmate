package com.review.reviewservice.util;

import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.UserRepository;
import com.review.reviewservice.service.CustomOAuth2UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class SecurityUtil {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(SecurityUtil.class);

    private final UserRepository userRepository;
    private final CustomOAuth2UserService customOAuth2UserService;

    /**
     * Reautentifică utilizatorul curent, reconstruind OAuth2User cu rolurile actualizate.
     *
     * @param username           Numele de utilizator (Bitbucket username)
     * @param originalAttributes Atributele originale primite de la providerul OAuth2
     */
    public void reAuthenticate(String username, Map<String, Object> originalAttributes) {
        User user = userRepository.findByUsername(username).orElse(null);
        log.info("SecurityUtil: Attempting to find user by username: {}", username);
        String provider = "bitbucket-login";
        String usernameAttributeKey = "username";
        Object auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof OAuth2AuthenticationToken token) {
            provider = token.getAuthorizedClientRegistrationId();
            if ("github-login".equals(provider)) {
                usernameAttributeKey = "login";
            }
        } else if (originalAttributes.containsKey("login")) {
            provider = "github-login";
            usernameAttributeKey = "login";
        }
        if (user == null) {
            if ("github-login".equals(provider) && originalAttributes.get("id") != null) {
                String githubUuid = String.valueOf(originalAttributes.get("id"));
                log.info("SecurityUtil: Attempting to find user by githubUuid: {}", githubUuid);
                user = userRepository.findByGithubUuid(githubUuid).orElse(null);
            } else if ("bitbucket-login".equals(provider) && originalAttributes.get("uuid") != null) {
                String bitbucketUuid = String.valueOf(originalAttributes.get("uuid"));
                log.info("SecurityUtil: Attempting to find user by bitbucketUuid: {}", bitbucketUuid);
                user = userRepository.findByBitbucketUuid(bitbucketUuid).orElse(null);
            }
        }
        if (user == null) {
            log.error("SecurityUtil: User not found for username: {} (provider: {})", username, provider);
            throw new UsernameNotFoundException("User not found: " + username);
        }
        log.info("SecurityUtil: User found: username={}, githubUuid={}, bitbucketUuid={}", user.getUsername(), user.getGithubUuid(), user.getBitbucketUuid());
        OAuth2User updatedOauthUser = customOAuth2UserService.buildOAuth2User(user, originalAttributes, usernameAttributeKey);
        OAuth2AuthenticationToken authenticationToken = new OAuth2AuthenticationToken(
                updatedOauthUser,
                updatedOauthUser.getAuthorities(),
                provider
        );
        SecurityContextHolder.getContext().setAuthentication(authenticationToken);
    }
}
