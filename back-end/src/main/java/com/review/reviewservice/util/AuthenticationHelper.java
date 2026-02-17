package com.review.reviewservice.util;

import com.review.reviewservice.exceptions.BadRequestException;
import com.review.reviewservice.exceptions.UnauthorizedException;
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
        String username = oauthUser.getAttribute(USERNAME_ATTRIBUTE);
        if (username == null) {
            throw new BadRequestException("The attribute 'username' is missing.");
        }
        return username;
    }
}