package com.review.reviewservice.util;

import com.review.reviewservice.exceptions.BadRequestException;
import com.review.reviewservice.exceptions.UnauthorizedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

/**
 * Utility class for extracting user information from OAuth2User.
 */
@Component
public class AuthenticationHelper {

    private static final String USERNAME_ATTRIBUTE = "username";

    public String getCurrentUsername(OAuth2User oauthUser) {
        if (oauthUser == null) {
            throw new UnauthorizedException("No authenticated user");
        }
        String username = oauthUser.getAttribute("username");
        if (username == null) {
            username = oauthUser.getAttribute("login");
        }
        if (username == null) {
            throw new BadRequestException("The attribute 'username' or 'login' is missing.");
        }
        return username;
    }

    public String getCurrentRegistrationId(Authentication authentication, OAuth2User oauthUser) {
        if (authentication instanceof OAuth2AuthenticationToken token) {
            return token.getAuthorizedClientRegistrationId();
        }

        if (oauthUser != null && oauthUser.getAttribute("id") != null) {
            return "github-login";
        }

        return "bitbucket-login";
    }

    public String getCurrentUuid(OAuth2User oauthUser) {
        if (oauthUser == null) {
            throw new UnauthorizedException("No authenticated user");
        }
        String uuid = oauthUser.getAttribute("uuid");
        if (uuid != null) {
            return uuid;
        }
        Object githubId = oauthUser.getAttribute("id");
        if (githubId != null) {
            return githubId.toString();
        }
        throw new BadRequestException("No UUID attribute found for current user.");
    }
}