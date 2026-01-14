package com.review.reviewservice.Constants;

public final class StringConstants {

    public static final String CHATGPT = "chatgpt";
    public static final String ANTHROPIC = "anthropic";
    public static final String GEMINI ="gemini";

    public static final double PRICE_DEFAULT_INPUT_PER_1K  = 0.010; // ~ $10 / 1M
    public static final double PRICE_DEFAULT_OUTPUT_PER_1K = 0.010; // ~ $10 / 1M

    public static final double PRICE_CHATGPT_INPUT_PER_1K  = 0.0025;   // ≈ $2.50 / 1M
    public static final double PRICE_CHATGPT_OUTPUT_PER_1K = 0.06;    // ≈ $6.00 / 1M

    public static final double PRICE_ANTHROPIC_INPUT_PER_1K  = 0.003;   // ≈ $3 / 1M
    public static final double PRICE_ANTHROPIC_OUTPUT_PER_1K = 0.015;  // ≈ $15 / 1M

    public static final double PRICE_ANTHROPIC_OPUS_INPUT_PER_1K  = 0.005; // ~ $5 / 1M
    public static final double PRICE_ANTHROPIC_OPUS_OUTPUT_PER_1K = 0.025; // ~ $25 / 1M

    public static final double PRICE_GEMINI_INPUT_PER_1K  = 0.002;    // ≈ $2 / 1M
    public static final double PRICE_GEMINI_OUTPUT_PER_1K = 0.006;    // ≈ $6 / 1M


    private StringConstants() {
        throw new UnsupportedOperationException("Constants class - cannot be instantiated");
    }
}
