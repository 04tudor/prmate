--liquibase formatted sql
--changeset coretchi:023-update-feedback-table

ALTER TABLE feedback ALTER COLUMN pr_id DROP NOT NULL;

ALTER TABLE feedback ADD COLUMN commit_hash VARCHAR(40) NULL;