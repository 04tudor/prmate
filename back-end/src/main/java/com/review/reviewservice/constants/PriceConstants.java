package com.review.reviewservice.constants;

public final class PriceConstants {

    // Default
    public static final double DEFAULT_INPUT_PER_1M  = 2.50;
    public static final double DEFAULT_OUTPUT_PER_1M = 10.00;

    // GPT-4o: $2.50 input / $10.00 output per 1M tokens
    public static final double OPENAI_GPT4O_INPUT_PER_1M     = 2.50;
    public static final double OPENAI_GPT4O_OUTPUT_PER_1M    = 10.00;

    // GPT-4o-mini: $0.15 input / $0.60 output per 1M tokens
    public static final double OPENAI_GPT4O_MINI_INPUT_PER_1M  = 0.15;
    public static final double OPENAI_GPT4O_MINI_OUTPUT_PER_1M = 0.60;

    // GPT-5.2 (latest): $1.75 input / $14.00 output per 1M tokens
    public static final double OPENAI_GPT5_2_INPUT_PER_1M      = 1.75;
    public static final double OPENAI_GPT5_2_OUTPUT_PER_1M     = 14.00;

    // Claude Sonnet 4.5: $3.00 input / $15.00 output per 1M tokens
    public static final double ANTHROPIC_CLAUDE_SONNET_INPUT_PER_1M  = 3.00;
    public static final double ANTHROPIC_CLAUDE_SONNET_OUTPUT_PER_1M = 15.00;

    // Claude Opus 4.5: $5.00 input / $25.00 output per 1M tokens
    public static final double ANTHROPIC_CLAUDE_OPUS_INPUT_PER_1M    = 5.00;
    public static final double ANTHROPIC_CLAUDE_OPUS_OUTPUT_PER_1M   = 25.00;

    // Claude Haiku 4.5: $1.00 input / $5.00 output per 1M tokens
    public static final double ANTHROPIC_CLAUDE_HAIKU_INPUT_PER_1M   = 1.00;
    public static final double ANTHROPIC_CLAUDE_HAIKU_OUTPUT_PER_1M  = 5.00;



    public static double getInputPrice(String aiNameLower, String modelLower) {
        if (aiNameLower.contains("anthropic") || aiNameLower.contains("claude")) {
            if (modelLower.contains("opus"))    return ANTHROPIC_CLAUDE_OPUS_INPUT_PER_1M;
            if (modelLower.contains("haiku"))   return ANTHROPIC_CLAUDE_HAIKU_INPUT_PER_1M;
            return ANTHROPIC_CLAUDE_SONNET_INPUT_PER_1M; // default Sonnet
        }


        if (modelLower.contains("gpt-4o-mini") || modelLower.contains("4o-mini")) {
            return OPENAI_GPT4O_MINI_INPUT_PER_1M;
        }
        if (modelLower.contains("gpt-4o")) {
            return OPENAI_GPT4O_INPUT_PER_1M;
        }
        if (modelLower.contains("gpt-5.2") || modelLower.contains("5.2") || modelLower.contains("latest")) {
            return OPENAI_GPT5_2_INPUT_PER_1M;
        }

        return DEFAULT_INPUT_PER_1M;
    }

    public static double getOutputPrice(String aiNameLower, String modelLower) {
        if (aiNameLower.contains("anthropic") || aiNameLower.contains("claude")) {
            if (modelLower.contains("opus"))    return ANTHROPIC_CLAUDE_OPUS_OUTPUT_PER_1M;
            if (modelLower.contains("haiku"))   return ANTHROPIC_CLAUDE_HAIKU_OUTPUT_PER_1M;
            return ANTHROPIC_CLAUDE_SONNET_OUTPUT_PER_1M;
        }


        if (modelLower.contains("gpt-4o-mini") || modelLower.contains("4o-mini")) {
            return OPENAI_GPT4O_MINI_OUTPUT_PER_1M;
        }
        if (modelLower.contains("gpt-4o")) {
            return OPENAI_GPT4O_OUTPUT_PER_1M;
        }
        if (modelLower.contains("gpt-5.2") || modelLower.contains("5.2") || modelLower.contains("latest")) {
            return OPENAI_GPT5_2_OUTPUT_PER_1M;
        }

        return DEFAULT_OUTPUT_PER_1M;
    }

    public static double calculateCost(String aiName, String model, int inputTokens, int outputTokens) {
        if (inputTokens < 0 || outputTokens < 0) {
            return 0.0;
        }
        String lowerAiName = (aiName != null ? aiName.toLowerCase() : "").trim();
        String lowerModel  = (model  != null ? model.toLowerCase()  : "").trim();

        double inputPricePer1M  = getInputPrice(lowerAiName, lowerModel);
        double outputPricePer1M = getOutputPrice(lowerAiName, lowerModel);

        double inputCost  = (inputTokens  / 1_000_000.0) * inputPricePer1M;
        double outputCost = (outputTokens / 1_000_000.0) * outputPricePer1M;

        return inputCost + outputCost;
    }
    private PriceConstants() {
        throw new UnsupportedOperationException("Constants class - cannot be instantiated");
    }

}