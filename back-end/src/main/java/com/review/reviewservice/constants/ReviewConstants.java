package com.review.reviewservice.constants;


import java.util.List;
import java.util.Set;

public final class ReviewConstants {

    private ReviewConstants() {
    }

    public static final int MAX_FILES_FOR_REVIEW = 200;

    public static final int REVIEW_MAX_TOKENS = 8192;

    public static final int MAX_FILES_FOR_PROJECT_ANALYSIS = 200;

    public static final long MAX_FILE_SIZE_BYTES = 100_000L;

    public static final List<String> CONFIG_PATTERNS = List.of(
            "application.yml", "application.yaml", "application.properties",
            "application-prod.yml", "application-dev.yml",
            ".env", ".env.example",
            "docker-compose.yml", "docker-compose.yaml",
            "Dockerfile",
            "nginx.conf",
            "tsconfig.json", "vite.config", "webpack.config",
            "tailwind.config", "postcss.config",
            ".eslintrc", ".prettierrc",
            "logback.xml", "logback-spring.xml",
            "liquibase.properties"
    );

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