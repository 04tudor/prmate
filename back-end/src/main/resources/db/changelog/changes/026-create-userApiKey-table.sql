--liquibase formatted sql
--changeset coretchi:026-create-userApiKey-table

CREATE TABLE user_api_keys (
                               id BIGSERIAL PRIMARY KEY,
                               user_id BIGINT NOT NULL,
                               provider VARCHAR(20) NOT NULL,
                               api_key VARCHAR(500) NOT NULL,
                               active BOOLEAN NOT NULL DEFAULT true,
                               created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                               updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                               CONSTRAINT fk_user_api_keys_user
                                   FOREIGN KEY (user_id)
                                       REFERENCES users(id)
                                       ON DELETE CASCADE,

                               CONSTRAINT uk_user_provider
                                   UNIQUE (user_id, provider)
);
