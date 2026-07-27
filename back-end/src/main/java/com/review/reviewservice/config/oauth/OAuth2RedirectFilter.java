package com.review.reviewservice.config.oauth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Slf4j
@Component
public class OAuth2RedirectFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String requestURI = request.getRequestURI();
        String queryString = request.getQueryString();

        if (requestURI != null && (requestURI.contains("/oauth2/authorization/") ||
                requestURI.startsWith("/oauth2/authorization/"))) {

            String redirectPath = request.getParameter("redirect");
            if (redirectPath != null && !redirectPath.isEmpty()) {
                if (isValidRedirectPath(redirectPath)) {
                    HttpSession session = request.getSession(true);
                    session.setAttribute("REDIRECT_AFTER_LOGIN", redirectPath);
                    try {
                        Cookie redirectCookie = new Cookie("OAUTH_REDIRECT", URLEncoder.encode(redirectPath, StandardCharsets.UTF_8));
                        redirectCookie.setPath("/");
                        redirectCookie.setMaxAge(300);
                        redirectCookie.setSecure(request.isSecure());
                        redirectCookie.setHttpOnly(true);
                        response.addCookie(redirectCookie);
                    } catch (Exception e) {
                        log.warn("Failed to create backup cookie: {}", e.getMessage());
                    }
                } else {
                    log.warn(" INVALID redirect path rejected: {}", redirectPath);
                }
            } else {
                log.warn(" No redirect parameter found in request");
                log.info(" All parameters: {}", request.getParameterMap().keySet());
            }
        }

        filterChain.doFilter(request, response);
    }

    private boolean isValidRedirectPath(String path) {
        if (path == null || path.isEmpty()) {
            log.warn("Rejected null or empty path");
            return false;
        }
        if (path.startsWith("http://") || path.startsWith("https://")) {
            log.warn("Rejected absolute URL: {}", path);
            return false;
        }
        if (path.contains("..")) {
            log.warn("Rejected path with '..': {}", path);
            return false;
        }
        return true;
    }
}