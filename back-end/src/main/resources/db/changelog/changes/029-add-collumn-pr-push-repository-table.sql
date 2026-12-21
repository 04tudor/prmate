-- liquibase formatted sql

-- changeset coretchi:029-add-collumn-pr-push-repository-table
ALTER TABLE repositories
    ADD COLUMN push_review_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN pr_review_enabled   BOOLEAN NOT NULL DEFAULT TRUE;