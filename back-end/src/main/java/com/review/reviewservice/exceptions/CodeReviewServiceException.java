package com.review.reviewservice.exceptions;

import org.springframework.http.HttpStatus;

public class CodeReviewServiceException extends ApiException {
    public CodeReviewServiceException(String message) {
        super(HttpStatus.INTERNAL_SERVER_ERROR, message);
    }

    public CodeReviewServiceException(String message, Throwable cause) {
        super(HttpStatus.INTERNAL_SERVER_ERROR, message, cause);
    }
}