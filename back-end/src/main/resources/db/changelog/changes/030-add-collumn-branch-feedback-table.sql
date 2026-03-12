-- liquibase formatted sql
-- changeset coretchi:030-add-collumn-pr-push-repository-table

ALTER TABLE feedback ADD COLUMN branch VARCHAR(255);
