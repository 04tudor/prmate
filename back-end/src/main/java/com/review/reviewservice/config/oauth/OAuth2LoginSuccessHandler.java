package com.review.reviewservice.config.oauth;

import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.UserRepository;
import com.review.reviewservice.service.RepositorySyncService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

@Slf4j
@Component
@RequiredArgsConstructor
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {
    private static final String SESSION_AUTH_EVENT = "AUTH_EVENT";
    private static final String SESSION_AUTH_METHOD = "AUTH_METHOD";

    private final RepositorySyncService repositorySyncService;
    private final UserRepository userRepository;

    @Value("${frontend.url}")
    private String frontendUrl;

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication) throws IOException {

        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();
        String registrationId = null;
        if (authentication.getAuthorities() != null && !authentication.getAuthorities().isEmpty()) {
            try {
                registrationId = (String) authentication.getClass().getMethod("getAuthorizedClientRegistrationId").invoke(authentication);
            } catch (Exception ignored) {}
        }
        if (registrationId == null && oauthUser.getAttributes().containsKey("uuid")) {
            registrationId = "bitbucket-login";
        } else if (registrationId == null && oauthUser.getAttributes().containsKey("id")) {
            registrationId = "github-login";
        }
        User user = null;
        if ("bitbucket-login".equals(registrationId)) {
            String bitbucketUuid = oauthUser.getAttribute("uuid");
            if (bitbucketUuid != null) {
                user = userRepository.findByBitbucketUuid(bitbucketUuid).orElse(null);
            }
        } else if ("github-login".equals(registrationId)) {
            Object githubIdObj = oauthUser.getAttribute("id");
            String githubUuid = githubIdObj != null ? String.valueOf(githubIdObj) : null;
            if (githubUuid != null) {
                user = userRepository.findByGithubUuid(githubUuid).orElse(null);
            }
        }
        if (user == null) {
            log.error("[OAuth2LoginSuccessHandler] User not found by provider UUID after OAuth authentication. Attributes: {}", oauthUser.getAttributes());
            throw new IllegalStateException("User not found after OAuth authentication by provider UUID");
        }

        repositorySyncService.initialSync(user, registrationId);

        String redirectUrl = getRedirectUrl(request, response, registrationId);

        response.sendRedirect(redirectUrl);
    }

    private String getRedirectUrl(HttpServletRequest request, HttpServletResponse response, String registrationId) {
        String savedPath = null;
        String authEvent = "login";
        String authMethod = "bitbucket-login".equals(registrationId) ? "Bitbucket" : "GitHub";

        HttpSession session = request.getSession(false);
        if (session != null) {

            savedPath = (String) session.getAttribute("REDIRECT_AFTER_LOGIN");
            if (savedPath != null && !savedPath.isEmpty()) {
                session.removeAttribute("REDIRECT_AFTER_LOGIN");
            } else {
                log.warn("REDIRECT_AFTER_LOGIN is null or empty in session");
            }

            String sessionAuthEvent = (String) session.getAttribute(SESSION_AUTH_EVENT);
            String sessionAuthMethod = (String) session.getAttribute(SESSION_AUTH_METHOD);
            if (sessionAuthEvent != null && !sessionAuthEvent.isBlank()) {
                authEvent = sessionAuthEvent;
                session.removeAttribute(SESSION_AUTH_EVENT);
            }
            if (sessionAuthMethod != null && !sessionAuthMethod.isBlank()) {
                authMethod = sessionAuthMethod;
                session.removeAttribute(SESSION_AUTH_METHOD);
            }
        } else {
            log.error(" Session is NULL - sessions not being preserved!");
        }

        if (savedPath == null || savedPath.isEmpty()) {
            Cookie[] cookies = request.getCookies();
            if (cookies != null) {
                for (Cookie cookie : cookies) {
                    if ("OAUTH_REDIRECT".equals(cookie.getName())) {
                        try {
                            savedPath = URLDecoder.decode(cookie.getValue(), StandardCharsets.UTF_8);

                            cookie.setMaxAge(0);
                            cookie.setPath("/api");
                            response.addCookie(cookie);

                            break;
                        } catch (Exception e) {
                            log.error("Failed to decode cookie: {}", e.getMessage());
                        }
                    }
                }
            } else {
                log.warn("️ No cookies found in request");
            }
        }

        String basePath = (savedPath != null && !savedPath.isEmpty()) ? savedPath : "/dashboard";
        String separator = basePath.contains("?") ? "&" : "?";
        return frontendUrl + basePath + separator + "auth_event=" + authEvent + "&auth_method=" + authMethod;
    }
}