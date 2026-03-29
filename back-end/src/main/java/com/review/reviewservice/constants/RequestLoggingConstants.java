package com.review.reviewservice.constants;

import java.util.Set;

public final class RequestLoggingConstants {

    public static final Set<String> EXCLUDED_PATH_PREFIXES = Set.of(
            "/actuator",
            "/audit",
            "/ws-feedback",
            "/user",
            "/feedbacks"
    );
    public static final int MAX_BODY_SIZE = 500_000; // 500KB in loc de 50KB

    public static final int TRUNCATE_SIZE = 10_000;  // 10KB in loc de 4KB

    private RequestLoggingConstants() {
        throw new UnsupportedOperationException("Constants class - cannot be instantiated");
    }
}
