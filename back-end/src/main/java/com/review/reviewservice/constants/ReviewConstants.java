package com.review.reviewservice.constants;


import java.util.Set;

public final class ReviewConstants {

    private ReviewConstants() {
    }

    public static final int MAX_FILES_FOR_REVIEW = 20;

    public static final long MAX_FILE_SIZE_BYTES = 100_000L;

    public static final Set<String> RELEVANT_CODE_EXTENSIONS = Set.of(
            ".java", ".kt", ".kts",
            ".js", ".ts", ".jsx", ".tsx",
            ".py", ".go", ".rs", ".php", ".rb", ".cs",
            ".cpp", ".c", ".h", ".hpp",
            ".swift", ".scala",
            ".html", ".css", ".scss", ".sass",
            ".json", ".yaml", ".yml", ".xml",
            ".sql", ".sh", ".bash",
            "Dockerfile"
    );

    public static final Set<String> IGNORED_FILE_NAMES = Set.of(
            "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
            "Cargo.lock", "pom.xml", "build.gradle", "Gemfile.lock"
    );

    public static final Set<String> IGNORED_PATHS = Set.of(
            "node_modules/", "target/", "build/", "dist/", ".git/", ".idea/"
    );
}