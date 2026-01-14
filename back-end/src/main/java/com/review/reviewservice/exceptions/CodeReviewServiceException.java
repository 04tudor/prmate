package com.review.reviewservice.exceptions;

public class CodeReviewServiceException extends RuntimeException {
    public CodeReviewServiceException(String message) {
        super(message);
    }

        public CodeReviewServiceException(String message, Throwable cause) {super(message, cause);}
}
