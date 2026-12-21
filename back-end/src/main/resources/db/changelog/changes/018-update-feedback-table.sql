
--liquibase formatted sql
--changeset coretchi:018-update-feedback-table
ALTER TABLE feedback
    ADD COLUMN IF NOT EXISTS repository_id BIGINT;

ALTER TABLE feedback
DROP CONSTRAINT IF EXISTS fk_feedback_repository;

ALTER TABLE feedback
    ADD CONSTRAINT fk_feedback_repository
        FOREIGN KEY (repository_id)
            REFERENCES repositories(id)
            ON DELETE CASCADE;