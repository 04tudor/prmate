package com.review.reviewservice.config.oauth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Slf4j
@Component
public class OAuth2RedirectFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String requestURI = request.getRequestURI();

        if (requestURI != null && requestURI.startsWith("/oauth2/authorization/")) {
            String redirectPath = request.getParameter("redirect");
            if (redirectPath != null && !redirectPath.isEmpty()) {
                HttpSession session = request.getSession(true);

                session.setAttribute("REDIRECT_AFTER_LOGIN", redirectPath);
            }
        }

        filterChain.doFilter(request, response);
    }
}