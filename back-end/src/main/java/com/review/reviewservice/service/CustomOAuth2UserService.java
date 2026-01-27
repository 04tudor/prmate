package com.review.reviewservice.service;

import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.Role;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.RoleRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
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

import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
@Service
@Slf4j
public class CustomOAuth2UserService
        implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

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

        String username = oauthUser.getAttribute("username");
        if (username == null) {
            throw new OAuth2AuthenticationException(
                    "Username not found in Bitbucket response");
        }

        User appUser = userRepository.findByUsername(username)
                .orElseGet(() ->
                        createNewUser(
                                oauthUser,
                                username,
                                userRequest.getAccessToken().getTokenValue()
                        )
                );



        return buildOAuth2User(appUser, oauthUser.getAttributes());
    }

    public OAuth2User buildOAuth2User(
            User appUser,
            Map<String, Object> attributes) {

        Set<GrantedAuthority> authorities =
                appUser.getRoles().stream()
                        .map(r -> new SimpleGrantedAuthority(r.getName()))
                        .collect(Collectors.toSet());

        return new DefaultOAuth2User(authorities, attributes, "username");
    }

    /**
     * Tokenul este folosit STRICT la creare user (email API)
     */
    private User createNewUser(
            OAuth2User oauthUser,
            String username,
            String accessToken) {

        String email =
                emailFetcherService.fetchPrimaryEmail(accessToken);

        String uuid = oauthUser.getAttribute("uuid");
        String name = oauthUser.getAttribute("display_name");
        String avatarUrl = extractAvatarUrl(oauthUser);

        Role defaultRole = roleRepository.findByName("ROLE_ADMIN")
                .orElseThrow(() ->
                        new IllegalStateException("ROLE_ADMIN not found"));

        AiModel defaultAiModel = aiModelRepository.findById(6L)
                .orElseThrow(() ->
                        new IllegalStateException("Default AiModel not found"));

        User user = new User();
        user.setUsername(username);
        user.setBitbucketUuid(uuid);
        user.setEmail(email);
        user.setName(name);
        user.setAvatar(avatarUrl);
        user.setEnabled(true);
        user.getRoles().add(defaultRole);
        user.setPreferredAiModel(defaultAiModel);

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
}