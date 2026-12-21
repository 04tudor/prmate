package com.review.reviewservice.util;

import lombok.extern.slf4j.Slf4j;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
public final class ReviewScoreExtractor {

    private static final Pattern EXPLICIT_100_POINT_PATTERN = Pattern.compile(
            "(?:overall\\s*)?(?:score|rating)\\s*[:\\-]?\\s*\\**\\s*(\\d{1,3})\\b|" +
            "(?:project\\s*)?(?:health\\s*)?score\\s*[:\\-]?\\s*\\**\\s*(\\d{1,3})\\b|" +
            "(\\d{1,3})\\s*/\\s*100\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern TEN_POINT_PATTERN = Pattern.compile(
            "(\\d{1,2})\\s*/\\s*10\\b|" +
            "(?:overall\\s*)?(?:score|rating)\\s*[:\\-]?\\s*(\\d{1,2})\\s*out\\s*of\\s*10\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern FIRST_INTEGER_PATTERN = Pattern.compile("\\b(\\d{1,3})\\b");

    private ReviewScoreExtractor() {
    }

    public static int extractScore(String content) {
        if (content == null || content.isBlank()) {
            return 0;
        }

        Integer explicitScore = extractFirstMatchingScore(EXPLICIT_100_POINT_PATTERN, content, false);
        if (explicitScore != null) {
            return explicitScore;
        }

        Integer scaledTenPointScore = extractFirstMatchingScore(TEN_POINT_PATTERN, content, true);
        if (scaledTenPointScore != null) {
            log.info("Converted legacy 10-point score {} to {}", scaledTenPointScore / 10, scaledTenPointScore);
            return scaledTenPointScore;
        }

        Matcher fallbackMatcher = FIRST_INTEGER_PATTERN.matcher(content);
        Integer lastInteger = null;
        while (fallbackMatcher.find()) {
            lastInteger = Integer.parseInt(fallbackMatcher.group(1));
        }

        return clamp(lastInteger != null ? lastInteger : 0);
    }

    private static Integer extractFirstMatchingScore(Pattern pattern, String content, boolean scaleTenPoint) {
        Matcher matcher = pattern.matcher(content);
        if (!matcher.find()) {
            return null;
        }

        for (int i = 1; i <= matcher.groupCount(); i++) {
            String group = matcher.group(i);
            if (group == null || group.isBlank()) {
                continue;
            }

            int rawScore = Integer.parseInt(group);
            return scaleTenPoint ? clamp(rawScore * 10) : clamp(rawScore);
        }

        return null;
    }

    private static int clamp(int score) {
        return Math.max(0, Math.min(100, score));
    }
}
