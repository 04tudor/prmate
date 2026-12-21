package com.review.reviewservice.exceptions;

import org.springframework.http.HttpStatus;

public class BitbucketPermissionsUnavailableException extends ApiException {
    public BitbucketPermissionsUnavailableException(String message) {
        super(HttpStatus.GONE, message);
    }

    public BitbucketPermissionsUnavailableException(String message, Throwable cause) {
        super(HttpStatus.GONE, message, cause);
    }
}

