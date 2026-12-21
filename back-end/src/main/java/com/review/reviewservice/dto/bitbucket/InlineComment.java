package com.review.reviewservice.dto.bitbucket;

public record InlineComment(
        String path,
        int lineNumber,
        String comment
) {
    public InlineComment {

        if (path == null || path.isBlank()) {
            throw new IllegalArgumentException("Path cannot be null or blank");
        }
        if (lineNumber < 1) {
            throw new IllegalArgumentException("Line number must be >= 1, got: " + lineNumber);
        }
        if (comment == null || comment.isBlank()) {
            throw new IllegalArgumentException("Comment cannot be null or blank");
        }
        path = path.trim().replaceAll("^/+", "").replaceAll("/+$", "");
    }

    public boolean isValid() {
        return path != null && !path.isBlank()
                && lineNumber >= 1
                && comment != null && !comment.isBlank();
    }
}