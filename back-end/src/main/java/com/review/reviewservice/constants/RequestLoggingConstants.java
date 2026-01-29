package com.review.reviewservice.constants;

import java.util.Set;

public final class RequestLoggingConstants {

    public static final Set<String> EXCLUDED_PATH_PREFIXES = Set.of(
            "/actuator",
            "/audit",
            "/admin",
            "/health",
            "/ws-feedback"
    );

    private RequestLoggingConstants() {
        throw new UnsupportedOperationException("Constants class - cannot be instantiated");
    }
}
