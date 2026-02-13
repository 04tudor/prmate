package com.review.reviewservice.constants;

import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.List;

public final class StringConstants {

    public static final String CHATGPT = "chatgpt";
    public static final String ANTHROPIC = "anthropic";
    public static final String GEMINI ="gemini";

    public static final String REGISTRATION_ID = "bitbucket-login";

    public static final String USERNAME_KEY = "username";

    public static final String WS_DEST = "/topic/feedback/";
    public static final String STAGE_KEY = "stage";
    public static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm 'EET'");

    public static final String DEFAULT_REPOSITORY_AI_NAME = "Anthropic";
    public static final String DEFAULT_REPOSITORY_AI_MODEL = "claude-opus-4-5-20251101";

    public static final String DEFAULT_AI_MODEL_NOT_FOUND = "Default AI model not found";

    public static final String REPOSITORY_NOT_FOUND = "Repository not found: ";
    public static final String FEEDBACK_NOT_FOUND = "Feedback not found: ";
    public static final String USER_NOT_FOUND = "User not found: ";
    public static final String AI_MODEL_NOT_FOUND = "AiModel not found: ";
    public static final String NO_USERS_FOUND = "No Users Found: ";

    public static final String EMAILS_URL = "https://api.bitbucket.org/2.0/user/emails";

    public static final List<String> DEFAULT_ASPECTS = Arrays.asList(
            "Summary",
            "Syntax & Style",
            "Correctness & Logic",
            "Potential Bugs",
            "Security Considerations",
            "Performance & Scalability",
            "Maintainability & Readability",
            "Documentation & Comments",
            "Best Practices & Design Principles",
            "Recommendations"
    );




    private StringConstants() {
        throw new UnsupportedOperationException("Constants class - cannot be instantiated");
    }
}
