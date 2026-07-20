package com.review.reviewservice.service.bitbucket;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.stream.Collectors;

final class BitbucketUrlUtils {

    private BitbucketUrlUtils() {
    }

    static String buildSrcUrl(String apiUrl, String repoFullName, String ref, String path) {
        String normalizedRef = encodePathSegment(ref);
        String normalizedPath = normalizePath(path);

        if (normalizedPath.isBlank()) {
            return String.format("%s/repositories/%s/src/%s/", apiUrl, repoFullName, normalizedRef);
        }

        return String.format("%s/repositories/%s/src/%s/%s",
                apiUrl,
                repoFullName,
                normalizedRef,
                encodePath(normalizedPath));
    }

    private static String encodePath(String path) {
        return Arrays.stream(path.split("/"))
                .filter(segment -> !segment.isBlank())
                .map(BitbucketUrlUtils::encodePathSegment)
                .collect(Collectors.joining("/"));
    }

    private static String encodePathSegment(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String normalizePath(String path) {
        if (path == null) {
            return "";
        }
        return path.trim()
                .replaceAll("^/+", "")
                .replaceAll("\\\\", "/");
    }
}
