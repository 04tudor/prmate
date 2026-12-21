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
@AllArgsConstructor
public class ReviewResult {

    private String generalFeedback;
    @Builder.Default
    private List<InlineComment> inlineComments;
    @Builder.Default
    private BigDecimal cost;
    @Builder.Default
    private Integer inputTokens;
    @Builder.Default
    private Integer outputTokens;
    @Builder.Default
    private boolean success = true;

    /** Usable response content exists, but generation stopped before completion. */
    private boolean incomplete;

    public ReviewResult() {
        this.inlineComments = new ArrayList<>();
        this.cost = BigDecimal.ZERO;
        this.inputTokens = 0;
        this.outputTokens = 0;
        this.success = true;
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
