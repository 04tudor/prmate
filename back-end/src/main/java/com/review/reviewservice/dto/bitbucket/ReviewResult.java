package com.review.reviewservice.dto.bitbucket;


import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;


@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReviewResult {

    private String generalFeedback;
    private List<InlineComment> inlineComments;
    private BigDecimal cost;
    private Integer inputTokens;
    private Integer outputTokens;
    private boolean success = true;

    {
        if (inlineComments == null) {
            inlineComments = new ArrayList<>();
        }
        if (cost == null) {
            cost = BigDecimal.valueOf(0.0);
        }
        if (inputTokens == null) {
            inputTokens = 0;
        }
        if (outputTokens == null) {
            outputTokens = 0;
        }
    }

    public static ReviewResult error(String message) {
        return ReviewResult.builder()
                .generalFeedback(message)
                .inlineComments(List.of())
                .cost(BigDecimal.valueOf(0.0))
                .inputTokens(0)
                .outputTokens(0)
                .success(false)
                .build();
    }

    public boolean hasInlineComments() {
        return inlineComments != null && !inlineComments.isEmpty();
    }

    public int getTotalTokens() {
        return (inputTokens != null ? inputTokens : 0) +
                (outputTokens != null ? outputTokens : 0);
    }
}