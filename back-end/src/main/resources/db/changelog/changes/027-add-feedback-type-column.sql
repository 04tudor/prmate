--liquibase formatted sql
--changeset coretchi:027-add-feedback-type-column
ALTER TABLE feedback ADD COLUMN feedback_type VARCHAR(20) NOT NULL DEFAULT 'PR_REVIEW';

UPDATE feedback SET feedback_type = 'PUSH_REVIEW' WHERE pr_id IS NULL AND commit_hash IS NOT NULL;
UPDATE feedback SET feedback_type = 'PR_REVIEW' WHERE pr_id IS NOT NULL;

