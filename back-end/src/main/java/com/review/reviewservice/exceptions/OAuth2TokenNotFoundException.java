package com.review.reviewservice.exceptions;

import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;

public class OAuth2TokenNotFoundException extends OAuth2AuthenticationException {

    public OAuth2TokenNotFoundException(String message) {
        super(new OAuth2Error("token_not_found", message, null));
    }

    public OAuth2TokenNotFoundException(String message, Throwable cause) {
        super(new OAuth2Error("token_not_found", message, null), cause);
    }
}
