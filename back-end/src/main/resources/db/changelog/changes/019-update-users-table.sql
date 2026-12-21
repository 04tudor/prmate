-- liquibase formatted sql

-- changeset coretchi:019-update-users-table
ALTER TABLE users
DROP COLUMN IF EXISTS review_aspects;


ALTER TABLE users
DROP CONSTRAINT IF EXISTS fk_ai_model;

ALTER TABLE users
    RENAME COLUMN ai_model_id TO preferred_ai_model_id;

ALTER TABLE users
    ADD CONSTRAINT fk_users_preferred_ai_model
        FOREIGN KEY (preferred_ai_model_id)
            REFERENCES ai_models(id)
            ON DELETE SET NULL;