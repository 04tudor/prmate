--liquibase formatted sql
--changeset coretchi:017-create-repositories-table

CREATE TABLE repositories (
    id                      BIGSERIAL PRIMARY KEY,
    full_name               VARCHAR(255)                NOT NULL,
    uuid                    VARCHAR(255)                NOT NULL,
    name                    VARCHAR(255),
    description             TEXT,
    permission              VARCHAR(50),
    user_id                 BIGINT                      NOT NULL,
    ai_model_id             BIGINT,
    review_aspects          TEXT                        NOT NULL DEFAULT 'Summary,Syntax & Style,Correctness & Logic,Potential Bugs,Security Considerations,Performance & Scalability,Maintainability & Readability,Documentation & Comments,Best Practices & Design Principles,Recommendations',
    review_enabled          BOOLEAN                     NOT NULL DEFAULT TRUE,
    last_synced_at          TIMESTAMP WITHOUT TIME ZONE,
    last_config_updated_at  TIMESTAMP WITHOUT TIME ZONE,

    -- Constrângeri
    CONSTRAINT fk_repositories_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_repositories_ai_model FOREIGN KEY (ai_model_id)
        REFERENCES ai_models(id) ON DELETE SET NULL
);