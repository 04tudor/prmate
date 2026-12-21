package com.review.reviewservice.util;

import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

public final class FeedbackCriticalDetector {

    private static final List<Pattern> CRITICAL_PATTERNS = List.of(
            Pattern.compile("(?im)^###\\s+critical\\b"),
            Pattern.compile("(?im)^critical\\s*\\([^\\n)]*\\)\\s*:"),
            Pattern.compile("(?im)^critical\\b"),
            Pattern.compile("(?im)^\\s*critical\\s{2,}"),
            Pattern.compile("(?im)-\\s*severity:\\s*critical\\b"),
            Pattern.compile("(?im)\\|\\s*critical\\s*\\|"),
            Pattern.compile("(?i)\\b(?:one|two|three|four|five|\\d+)\\s+critical\\s+(?:\\w+\\s+){0,2}issues?\\b"),
            Pattern.compile("(?i)\\bcritical\\s+correctness\\s+issues?\\b"),
            Pattern.compile("(?i)\\bcritical\\b(?:\\W+\\w+){0,3}\\W+bug\\b"),
            Pattern.compile("(?i)\\bbug\\b(?:\\W+\\w+){0,3}\\W+critical\\b"),
            Pattern.compile("(?i)\\bcritical\\b(?:\\W+\\w+){0,3}\\W+vulnerab"),
            Pattern.compile("(?i)\\bcritical\\b(?:\\W+\\w+){0,3}\\W+issue\\b")
    );

    private FeedbackCriticalDetector() {
    }

    public static boolean containsCritical(String comment) {
        if (comment == null || comment.isBlank()) {
            return false;
        }

        for (Pattern pattern : CRITICAL_PATTERNS) {
            if (pattern.matcher(comment).find()) {
                return true;
            }
        }

        String normalized = comment.toLowerCase(Locale.ROOT);
        return normalized.contains("critical bug")
                || normalized.contains("critical copy-paste bug")
                || normalized.contains("critical correctness issue")
                || normalized.contains("critical correctness issues")
                || normalized.contains("critical security")
                || normalized.contains("severity: critical");
    }
}
