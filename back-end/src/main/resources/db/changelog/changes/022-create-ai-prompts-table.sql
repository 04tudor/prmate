--liquibase formatted sql
--changeset coretchi:022-create-ai-prompts-table

CREATE TABLE IF NOT EXISTS ai_prompts (
    id              BIGSERIAL                   PRIMARY KEY,
    prompt_key      VARCHAR(100)                NOT NULL,
    prompt_template TEXT                        NOT NULL,
    description     VARCHAR(500)                NOT NULL,
    is_active       BOOLEAN                     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_prompts_prompt_key ON ai_prompts (prompt_key);
CREATE INDEX IF NOT EXISTS idx_ai_prompts_is_active ON ai_prompts (is_active);
CREATE INDEX IF NOT EXISTS idx_ai_prompts_prompt_key_active ON ai_prompts (prompt_key, is_active);


INSERT INTO ai_prompts (prompt_key, prompt_template, description, is_active, created_at, updated_at)
VALUES
(
    'chat_system_prompt',
    'You are a friendly and knowledgeable AI assistant named %s, assisting user ''%s''. Provide helpful, concise, and engaging responses. Use a conversational tone and adapt to the user''s context based on the chat history.',
    'Default chat system prompt',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    'review_system_prompt',
    'You are an expert senior code reviewer specializing in Java and modern front-end development.
Provide feedback in two parts: general feedback and inline comments.

### General Feedback',
    'Default review system prompt',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    'review_aspects_prompt',
    'Respond with the specified aspect sections below, in the order listed, using Markdown headings and concise bullet points.
    Do NOT include any additional titles or extraneous text.
    Focus exclusively on actionable feedback for each aspect
    ',
    'Default Format  response for aspect section',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    'review_score_prompt',
    '#### {next_section_number}. Rate / Overall Score
            Finally, on the next line, output ONLY a single integer between 1 and 100 representing the overall quality of the pull request,
                        followed by one concise sentence justifying the score. Format:
                        Score: <number> - <short explanation>',
    'Default instructions for final section score',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    'review_inline_comments_prompt',
    'For each file, provide specific, concise comments tied to exact line numbers where improvements are needed.
                        Use the following JSON format for inline comments:
                        ```json
                        [
                          {
                            "path": "file/path",
                            "lineNumber": 42,
                            "comment": "Short, actionable comment (1 sentence) - (Your ai Name and model)."
                          }
                        ]
                        ```
                        Ensure line numbers are accurate based on the provided file content.
                        If no inline comments are needed for a file, return an empty array.','Default instructions for Inline Comments',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
