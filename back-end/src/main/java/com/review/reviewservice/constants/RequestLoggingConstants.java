package com.review.reviewservice.constants;

import java.util.Set;

public final class RequestLoggingConstants {

    public static final Set<String> EXCLUDED_PATH_PREFIXES = Set.of(
            "/actuator",
            "/audit",
            "/ws-feedback"
    );
    public static final int MAX_BODY_SIZE = 500_000; // 500KB în loc de 50KB

    public static final int TRUNCATE_SIZE = 10_000;  // 10KB în loc de 4KB

    private RequestLoggingConstants() {
        throw new UnsupportedOperationException("Constants class - cannot be instantiated");
    }
}
