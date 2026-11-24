package com.review.reviewservice.service.review;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.dto.bitbucket.ReviewResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ReviewResponseServiceTest {

    private ReviewResponseService service;

    @BeforeEach
    void setUp() {
        service = new ReviewResponseService(new ObjectMapper());
    }

    @Test
    void shouldRemoveInlineCommentsJsonFromGeneralFeedback() {
        // Simulate AI response content EXACTLY as the user showed -
        // with Overall Quality Score at end, then JSON array
        String content = """
            ## Code Review
            
            ### 1. Package Structure
            Package declaration 'src.main.java...' is incorrect.
            
            ### 2. Import Issues
            Import from 'com.example.cofetarie' doesn't match.
            
            ### 12. Overall Quality Score
            Score: 42 - The code demonstrates understanding of Spring Boot layered architecture and basic patterns, but contains a critical logic bug, broken package structure that prevents compilation, security vulnerabilities including unrestricted CORS and no input validation, and inconsistent error handling that would cause production issues.
            
            [
              {
                "path": "src/main/java/com/review/reviewservice/Controllers/ProduseController.java",
                "lineNumber": 1,
                "comment": "Package declaration 'src.main.java...' is incorrect - should not include src/main/java. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Controllers/ProduseController.java",
                "lineNumber": 3,
                "comment": "Import from 'com.example.cofetarie' doesn't match the declared package structure, will cause compilation failure. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Controllers/ProduseController.java",
                "lineNumber": 15,
                "comment": "@CrossOrigin without origins parameter allows any domain - security risk. Specify allowed origins. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Controllers/ProduseController.java",
                "lineNumber": 33,
                "comment": "Accepting entity directly allows ID injection. Use a dedicated DTO for create operations. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Controllers/ProduseController.java",
                "lineNumber": 45,
                "comment": "Typo: 'Stears' should be 'Sters'. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Repository/ProduseRepository.java",
                "lineNumber": 15,
                "comment": "Query orders by price DESC but method name suggests finding cheapest - logic contradiction. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Services/ProduseService.java",
                "lineNumber": 35,
                "comment": "orElseThrow() without argument throws NoSuchElementException with no message - use custom exception. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Services/ProduseService.java",
                "lineNumber": 54,
                "comment": "updateProduse silently ignores not-found case - should throw exception or return status. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Services/ProduseService.java",
                "lineNumber": 96,
                "comment": "BUG: Calls bomboaneCeContinIndulcitori() instead of produsePentruDiabetici() - returns wrong data. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Entity/Produse.java",
                "lineNumber": 16,
                "comment": "Using double for price can cause precision issues. Consider BigDecimal for monetary values. (Claude claude-sonnet-4-20250514)"
              },
              {
                "path": "src/main/java/com/review/reviewservice/Main.java",
                "lineNumber": 5,
                "comment": "Empty Main class serves no purpose in Spring Boot app - should use @SpringBootApplication class or remove. (Claude claude-sonnet-4-20250514)"
              }
            ]
            
            ### Estimated Cost
            Tokens: 9571 , Total: $0,130 USD
            """;

        FileData file1 = new FileData(
                "src/main/java/com/review/reviewservice/Controllers/ProduseController.java",
                "package src.main.java;\nimport com.example.cofetarie;\n// line 3\n// line 4\n// line 5\n// line 6\n// line 7\n// line 8\n// line 9\n// line 10\n// line 11\n// line 12\n// line 13\n// line 14\n@CrossOrigin\nclass ProduseController {\n// line 17\n// line 18\n// line 19\n// line 20\n// line 21\n// line 22\n// line 23\n// line 24\n// line 25\n// line 26\n// line 27\n// line 28\n// line 29\n// line 30\n// line 31\n// line 32\npublic void create(Entity e) {}\n// line 34\n// line 35\n// line 36\n// line 37\n// line 38\n// line 39\n// line 40\n// line 41\n// line 42\n// line 43\n// line 44\nreturn \"Stears\";\n}"
        );

        FileData file2 = new FileData(
                "src/main/java/com/review/reviewservice/Repository/ProduseRepository.java",
                "package repo;\n// line 2\n// line 3\n// line 4\n// line 5\n// line 6\n// line 7\n// line 8\n// line 9\n// line 10\n// line 11\n// line 12\n// line 13\n// line 14\n@Query(value = \"ORDER BY price DESC\")\npublic List<Produs> findCheapest();"
        );

        FileData file3 = new FileData(
                "src/main/java/com/review/reviewservice/Services/ProduseService.java",
                "package service;\n" + "// line\n".repeat(94) + "return bomboaneCeContinIndulcitori();"
        );

        FileData file4 = new FileData(
                "src/main/java/com/review/reviewservice/Entity/Produse.java",
                "package entity;\n" + "// line\n".repeat(14) + "private double price;"
        );

        FileData file5 = new FileData(
                "src/main/java/com/review/reviewservice/Main.java",
                "package main;\n// line 2\n// line 3\n// line 4\npublic class Main {}"
        );

        List<FileData> files = List.of(file1, file2, file3, file4, file5);

        String rawResponse = """
            {
              "choices": [
                {
                  "message": {
                    "content": %s
                  }
                }
              ],
              "usage": {
                "prompt_tokens": 1000,
                "completion_tokens": 500
              }
            }
            """.formatted(escapeJsonString(content));

        ReviewResult result = service.process(rawResponse, "OpenAI", BigDecimal.valueOf(0.05), 1000, 500, files);

        // Verify inline comments were parsed
        assertFalse(result.getInlineComments().isEmpty(), "Inline comments should be parsed");
        assertEquals(11, result.getInlineComments().size(), "Should have parsed 11 inline comments");

        // Verify the JSON array is NOT in the general feedback
        String feedback = result.getGeneralFeedback();
        System.out.println("=== FEEDBACK START ===");
        System.out.println(feedback);
        System.out.println("=== FEEDBACK END ===");

        assertFalse(feedback.contains("\"path\""), "General feedback should not contain JSON path field");
        assertFalse(feedback.contains("\"lineNumber\""), "General feedback should not contain JSON lineNumber field");
        assertFalse(feedback.contains("\"comment\""), "General feedback should not contain JSON comment field");

        // Verify the general feedback content is preserved
        assertTrue(feedback.contains("Code Review"), "General feedback should contain Code Review");
        assertTrue(feedback.contains("Overall Quality Score"), "General feedback should contain score");
    }

    @Test
    void shouldRecoverTruncatedJsonArray() {
        // Simulate a truncated AI response where JSON is cut off mid-way
        String content = """
            ## Code Review
            
            Score: 45 - Good overall structure.
            
            [
              {
                "path": "src/main/java/Service.java",
                "lineNumber": 42,
                "comment": "Use BigDecimal for financial calculations. (Claude Sonnet 4)"
              },
              {
                "path": "src/main/java/Controller.java",
                "lineNumber": 15,
                "comment": "Method lacks @Transactional annotation. (Claude Sonnet 4)"
              },
              {
                "path": "src/main/java/Config.java",
                "lineNumber": 68,
                "comment": "CSRF is disabled but app uses session-based auth. (Claude Sonnet 4)"
              },
              {
                "path": "src/main/java/Filter.java",
                "lineNumber": 167,
                "comment":
            """;
        // Note: JSON is truncated - no closing ] and last comment is incomplete

        FileData file1 = new FileData("src/main/java/Service.java", "line1\n".repeat(50));
        FileData file2 = new FileData("src/main/java/Controller.java", "line1\n".repeat(20));
        FileData file3 = new FileData("src/main/java/Config.java", "line1\n".repeat(70));
        FileData file4 = new FileData("src/main/java/Filter.java", "line1\n".repeat(170));

        List<FileData> files = List.of(file1, file2, file3, file4);

        String rawResponse = """
            {
              "choices": [
                {
                  "message": {
                    "content": %s
                  }
                }
              ],
              "usage": {
                "prompt_tokens": 10000,
                "completion_tokens": 4096
              }
            }
            """.formatted(escapeJsonString(content));

        ReviewResult result = service.process(rawResponse, "OpenAI", BigDecimal.valueOf(0.10), 10000, 4096, files);

        // Should recover at least the 3 complete comments
        assertTrue(result.getInlineComments().size() >= 3,
                "Should recover at least 3 complete inline comments from truncated JSON, got: " + result.getInlineComments().size());

        // The incomplete 4th comment should be skipped
        String feedback = result.getGeneralFeedback();
        assertFalse(feedback.contains("\"path\""), "General feedback should not contain JSON");
        assertTrue(feedback.contains("Score: 45"), "General feedback should preserve score");
    }

    @Test
    void shouldRemoveFencedJsonBlockFromGeneralFeedback() {
        String content = """
            ## Code Review
            
            Good overall structure.
            
            ```json
            [
              {
                "path": "src/Main.java",
                "lineNumber": 5,
                "comment": "Missing validation"
              }
            ]
            ```
            """;

        FileData file = new FileData(
                "src/Main.java",
                "line1\nline2\nline3\nline4\nvalidation here"
        );

        String rawResponse = """
            {
              "choices": [
                {
                  "message": {
                    "content": %s
                  }
                }
              ],
              "usage": {
                "prompt_tokens": 500,
                "completion_tokens": 200
              }
            }
            """.formatted(escapeJsonString(content));

        ReviewResult result = service.process(rawResponse, "OpenAI", BigDecimal.valueOf(0.02), 500, 200, List.of(file));

        String feedback = result.getGeneralFeedback();
        assertFalse(feedback.contains("```json"), "General feedback should not contain fenced JSON block");
        assertFalse(feedback.contains("\"path\""), "General feedback should not contain JSON");
        assertTrue(feedback.contains("Good overall structure"), "General feedback should preserve text");
    }

    @Test
    void shouldExtractAnthropicTextAfterThinkingBlock() {
        String rawResponse = """
                {
                  "content": [
                    {"type": "thinking", "thinking": ""},
                    {"type": "text", "text": "## Review\\nNo issues found."}
                  ],
                  "stop_reason": "end_turn",
                  "usage": {
                    "input_tokens": 100,
                    "output_tokens": 20
                  }
                }
                """;

        ReviewResult result = service.process(
                rawResponse,
                "Anthropic",
                BigDecimal.valueOf(0.002),
                100,
                20,
                List.of()
        );

        assertTrue(result.getGeneralFeedback().contains("No issues found."));
        assertFalse(result.getGeneralFeedback().contains("AI returned empty content"));
    }

    @Test
    void shouldDetectAnthropicResponseTruncatedByTokenLimit() {
        String rawResponse = """
                {
                  "content": [
                    {"type": "text", "text": "Partial audit"}
                  ],
                  "stop_reason": "max_tokens",
                  "usage": {
                    "input_tokens": 8440,
                    "output_tokens": 4096
                  }
                }
                """;

        assertTrue(service.isResponseTruncated(rawResponse, "Anthropic"));
    }

    @Test
    void shouldTreatCompletedAnthropicResponseAsNotTruncated() {
        String rawResponse = """
                {
                  "content": [
                    {"type": "text", "text": "Complete audit"}
                  ],
                  "stop_reason": "end_turn"
                }
                """;

        assertFalse(service.isResponseTruncated(rawResponse, "Anthropic"));
    }

    @Test
    void shouldFailThinkingOnlyResponseAndPreserveUsageAndCost() {
        ReviewResult result = service.process(
                "{\"content\":[{\"type\":\"thinking\",\"thinking\":\"hidden\"}],\"stop_reason\":\"end_turn\"}",
                "Anthropic", new BigDecimal("0.420018"), 58086, 16384, List.of());
        assertFalse(result.isSuccess());
        assertEquals(new BigDecimal("0.420018"), result.getCost());
        assertEquals(16384, result.getOutputTokens());
        assertTrue(result.getInlineComments().isEmpty());
    }

    @Test
    void shouldRetainUsableTextFromTruncatedReview() {
        ReviewResult result = service.process(
                "{\"content\":[{\"type\":\"text\",\"text\":\"Partial review\"}],\"stop_reason\":\"max_tokens\"}",
                "Anthropic", BigDecimal.ONE, 100, 16384, List.of());
        assertFalse(result.isSuccess());
        assertTrue(result.isIncomplete());
        assertTrue(result.getGeneralFeedback().contains("Partial review"));
        assertEquals(BigDecimal.ONE, result.getCost());
    }

    private String escapeJsonString(String s) {
        return "\"" + s
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t")
                + "\"";
    }
}

