--liquibase formatted sql
--changeset coretchi:014 -update-feedback-table
ALTER TABLE feedback DROP COLUMN IF EXISTS user_key;
ALTER TABLE feedback DROP CONSTRAINT IF EXISTS fk_feedback_user;
ALTER TABLE feedback DROP COLUMN IF EXISTS user_id;


ALTER TABLE feedback
    ADD COLUMN IF NOT EXISTS pr_author_uuid        VARCHAR(100),
    ADD COLUMN IF NOT EXISTS pr_author_username    VARCHAR(100),
    ADD COLUMN IF NOT EXISTS reviewed_by_username  VARCHAR(100);
