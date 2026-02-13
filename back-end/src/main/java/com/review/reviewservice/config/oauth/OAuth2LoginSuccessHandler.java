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
        String username = oauthUser.getAttribute("username");

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalStateException("User not found after OAuth authentication: " + username));

        repositorySyncService.initialSync(user);

        String redirectUrl = getRedirectUrl(request, response);

        response.sendRedirect(redirectUrl);
    }

    private String getRedirectUrl(HttpServletRequest request, HttpServletResponse response) {
        String savedPath = null;

        HttpSession session = request.getSession(false);
        if (session != null) {

            savedPath = (String) session.getAttribute("REDIRECT_AFTER_LOGIN");
            if (savedPath != null && !savedPath.isEmpty()) {
                session.removeAttribute("REDIRECT_AFTER_LOGIN");
            } else {
                log.warn("REDIRECT_AFTER_LOGIN is null or empty in session");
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

        if (savedPath != null && !savedPath.isEmpty()) {
            return frontendUrl + savedPath;
        }

        return frontendUrl + "/dashboard";
    }
}