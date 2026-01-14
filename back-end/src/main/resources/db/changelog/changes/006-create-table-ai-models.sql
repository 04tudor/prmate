-- liquibase formatted sql

-- changeset antonrotaru:006-create-table-ai-models
CREATE TABLE ai_models (
    id BIGSERIAL PRIMARY KEY,
    ai VARCHAR(50) NOT NULL,
    model VARCHAR(100) NOT NULL,
    CONSTRAINT uk_ai_models_ai_model UNIQUE (ai, model)
);

-- Insert values for ChatGPT models
INSERT INTO ai_models (ai, model) VALUES ('ChatGPT', 'gpt-4o-mini');
INSERT INTO ai_models (ai, model) VALUES ('ChatGPT', 'gpt-4o');
INSERT INTO ai_models (ai, model) VALUES ('ChatGPT', 'gpt-5.2');
INSERT INTO ai_models (ai, model) VALUES ('ChatGPT', 'gpt-5.2-chat-latest');

-- Insert values for Anthropic models
INSERT INTO ai_models (ai, model) VALUES ('Anthropic', 'claude-sonnet-4-5-20250929');
INSERT INTO ai_models (ai, model) VALUES ('Anthropic', 'claude-opus-4-5-20251101');
INSERT INTO ai_models (ai, model) VALUES ('Anthropic', 'claude-haiku-4-5-20251001');