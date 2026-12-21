package com.review.reviewservice.constants;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class PriceConstants {

    private static final int COST_SCALE = 6;

    private static final BigDecimal ONE_MILLION = new BigDecimal("1000000");

    // Default
    public static final double DEFAULT_INPUT_PER_1M  = 2.50;
    public static final double DEFAULT_OUTPUT_PER_1M = 10.00;

    // GPT-4o mini: $0.15 input / $0.60 output per 1M tokens
    public static final double OPENAI_GPT4O_MINI_INPUT_PER_1M  = 0.15;
    public static final double OPENAI_GPT4O_MINI_OUTPUT_PER_1M = 0.60;

    // GPT-5.6 Luna: $2.00 input / $12.00 output per 1M tokens
    public static final double OPENAI_GPT5_6_LUNA_INPUT_PER_1M  = 2.00;
    public static final double OPENAI_GPT5_6_LUNA_OUTPUT_PER_1M = 12.00;

    // GPT-5.6 Terra: $5.00 input / $30.00 output per 1M tokens
    public static final double OPENAI_GPT5_6_TERRA_INPUT_PER_1M  = 5.00;
    public static final double OPENAI_GPT5_6_TERRA_OUTPUT_PER_1M = 30.00;

    // GPT-5.6 Sol: $10.00 input / $60.00 output per 1M tokens
    public static final double OPENAI_GPT5_6_SOL_INPUT_PER_1M  = 10.00;
    public static final double OPENAI_GPT5_6_SOL_OUTPUT_PER_1M = 60.00;

    // GPT-5.5: $12.50 input / $75.00 output per 1M tokens
    public static final double OPENAI_GPT5_5_INPUT_PER_1M  = 12.50;
    public static final double OPENAI_GPT5_5_OUTPUT_PER_1M = 75.00;

    // GPT-5.4: $5.00 input / $30.00 output per 1M tokens
    public static final double OPENAI_GPT5_4_INPUT_PER_1M  = 5.00;
    public static final double OPENAI_GPT5_4_OUTPUT_PER_1M = 30.00;

    // GPT-5.2 is kept as a fallback legacy value for older configured models
    public static final double OPENAI_GPT5_2_INPUT_PER_1M  = 1.75;
    public static final double OPENAI_GPT5_2_OUTPUT_PER_1M = 14.00;

    // Claude Sonnet 4.5 / 4.6: $3.00 input / $15.00 output per 1M tokens
    public static final double ANTHROPIC_CLAUDE_SONNET_INPUT_PER_1M  = 3.00;
    public static final double ANTHROPIC_CLAUDE_SONNET_OUTPUT_PER_1M = 15.00;

    // Claude Opus 4.5 / 4.6 / 4.7: $5.00 input / $25.00 output per 1M tokens
    public static final double ANTHROPIC_CLAUDE_OPUS_INPUT_PER_1M    = 5.00;
    public static final double ANTHROPIC_CLAUDE_OPUS_OUTPUT_PER_1M   = 25.00;

    // Claude Haiku 4.5: $1.00 input / $5.00 output per 1M tokens
    public static final double ANTHROPIC_CLAUDE_HAIKU_INPUT_PER_1M   = 1.00;
    public static final double ANTHROPIC_CLAUDE_HAIKU_OUTPUT_PER_1M  = 5.00;

    // Claude Fable 5: $10.00 input / $50.00 output per 1M tokens
    public static final double ANTHROPIC_CLAUDE_FABLE_INPUT_PER_1M   = 10.00;
    public static final double ANTHROPIC_CLAUDE_FABLE_OUTPUT_PER_1M  = 50.00;

    // Gemini 3 Pro Preview: $2.00 input / $12.00 output per 1M tokens
    public static final double GEMINI_3_PRO_INPUT_PER_1M  = 2.00;
    public static final double GEMINI_3_PRO_OUTPUT_PER_1M = 12.00;

    // Gemini 3 DEEP THINK acelasi pret ca pro: $2.00 input / $12.00 output per 1M tokens
    public static final double GEMINI_3_DEEP_THINK_INPUT_PER_1M  = 2.00;
    public static final double GEMINI_3_DEEP_THINK_OUTPUT_PER_1M = 12.00;

    // Gemini 3 Flash Preview: $0.50 input / $3.00 output per 1M tokens
    public static final double GEMINI_3_FLASH_INPUT_PER_1M  = 0.50;
    public static final double GEMINI_3_FLASH_OUTPUT_PER_1M = 3.00;


    public static double getInputPrice(String aiNameLower, String modelLower) {

        if (aiNameLower.contains("anthropic") || aiNameLower.contains("claude")) {
            if (modelLower.contains("fable"))   return ANTHROPIC_CLAUDE_FABLE_INPUT_PER_1M;
            if (modelLower.contains("opus"))    return ANTHROPIC_CLAUDE_OPUS_INPUT_PER_1M;
            if (modelLower.contains("haiku"))   return ANTHROPIC_CLAUDE_HAIKU_INPUT_PER_1M;
            return ANTHROPIC_CLAUDE_SONNET_INPUT_PER_1M; // default Sonnet
        }

        if (aiNameLower.contains("openai") || aiNameLower.contains("chatgpt")
                || aiNameLower.contains("gpt")) {
            if (matchesAny(modelLower, "gpt-4o-mini", "4o-mini")) return OPENAI_GPT4O_MINI_INPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.6-sol", "5.6-sol")) return OPENAI_GPT5_6_SOL_INPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.6-terra", "5.6-terra")) return OPENAI_GPT5_6_TERRA_INPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.6-luna", "5.6-luna")) return OPENAI_GPT5_6_LUNA_INPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.5", "5.5")) return OPENAI_GPT5_5_INPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.4", "5.4")) return OPENAI_GPT5_4_INPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.2", "5.2", "latest")) return OPENAI_GPT5_2_INPUT_PER_1M;
            return DEFAULT_INPUT_PER_1M;
        }

        if (aiNameLower.contains("gemini") || aiNameLower.contains("google")) {
            if (matchesAny(modelLower, "deep-think", "deepthink"))
                return GEMINI_3_DEEP_THINK_INPUT_PER_1M;
            if (matchesAny(modelLower, "gemini-3.1-pro-preview", "gemini-3.1-pro", "3.1-pro", "3.1 pro"))
                return GEMINI_3_PRO_INPUT_PER_1M;
            if (matchesAny(modelLower, "gemini-3-flash-preview", "3-flash", "3 flash", "3flash"))
                return GEMINI_3_FLASH_INPUT_PER_1M;

            //default gemini
            return GEMINI_3_FLASH_INPUT_PER_1M;
        }

        return DEFAULT_INPUT_PER_1M;
    }

    public static double getOutputPrice(String aiNameLower, String modelLower) {
        if (aiNameLower.contains("anthropic") || aiNameLower.contains("claude")) {
            if (modelLower.contains("fable"))   return ANTHROPIC_CLAUDE_FABLE_OUTPUT_PER_1M;
            if (modelLower.contains("opus"))    return ANTHROPIC_CLAUDE_OPUS_OUTPUT_PER_1M;
            if (modelLower.contains("haiku"))   return ANTHROPIC_CLAUDE_HAIKU_OUTPUT_PER_1M;
            return ANTHROPIC_CLAUDE_SONNET_OUTPUT_PER_1M;
        }

        if (aiNameLower.contains("openai") || aiNameLower.contains("chatgpt")
                || aiNameLower.contains("gpt")) {
            if (matchesAny(modelLower, "gpt-4o-mini", "4o-mini")) return OPENAI_GPT4O_MINI_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.6-sol", "5.6-sol")) return OPENAI_GPT5_6_SOL_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.6-terra", "5.6-terra")) return OPENAI_GPT5_6_TERRA_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.6-luna", "5.6-luna")) return OPENAI_GPT5_6_LUNA_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.5", "5.5")) return OPENAI_GPT5_5_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.4", "5.4")) return OPENAI_GPT5_4_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gpt-5.2", "5.2", "latest")) return OPENAI_GPT5_2_OUTPUT_PER_1M;
            return DEFAULT_OUTPUT_PER_1M;
        }

        if (aiNameLower.contains("gemini") || aiNameLower.contains("google")) {
            if (matchesAny(modelLower, "deep-think", "deepthink"))
                return GEMINI_3_DEEP_THINK_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gemini-3.1-pro-preview", "gemini-3.1-pro", "3.1-pro", "3.1 pro"))
                return GEMINI_3_PRO_OUTPUT_PER_1M;
            if (matchesAny(modelLower, "gemini-3-flash-preview", "3-flash", "3 flash", "3flash"))
                return GEMINI_3_FLASH_OUTPUT_PER_1M;
            return GEMINI_3_FLASH_OUTPUT_PER_1M;
        }

        return DEFAULT_OUTPUT_PER_1M;
    }

    public static BigDecimal calculateCost(String aiName, String model, int inputTokens, int outputTokens) {
        if (inputTokens < 0 || outputTokens < 0) return BigDecimal.ZERO;

        String lowerAiName = (aiName != null ? aiName.toLowerCase() : "").trim();
        String lowerModel  = (model  != null ? model.toLowerCase()  : "").trim();

        BigDecimal inputTokensBD = new BigDecimal(inputTokens);
        BigDecimal outputTokensBD = new BigDecimal(outputTokens);

        BigDecimal inputPricePer1M = BigDecimal.valueOf(getInputPrice(lowerAiName, lowerModel));
        BigDecimal outputPricePer1M = BigDecimal.valueOf(getOutputPrice(lowerAiName, lowerModel));

        BigDecimal inputCost = inputTokensBD
                .multiply(inputPricePer1M)
                .divide(ONE_MILLION, COST_SCALE, RoundingMode.HALF_UP);

        BigDecimal outputCost = outputTokensBD
                .multiply(outputPricePer1M)
                .divide(ONE_MILLION, COST_SCALE, RoundingMode.HALF_UP);

        return inputCost.add(outputCost);
    }

    private PriceConstants() {
        throw new UnsupportedOperationException("Constants class - cannot be instantiated");
    }

    private static boolean matchesAny(String value, String... needles) {
        for (String needle : needles) {
            if (value.contains(needle)) {
                return true;
            }
        }
        return false;
    }
}
