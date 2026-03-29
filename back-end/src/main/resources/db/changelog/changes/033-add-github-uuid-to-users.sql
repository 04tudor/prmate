-- liquibase formatted sql
-- changeset coretchi:033-add-github-uuid-to-users.sql
ALTER TABLE users ADD COLUMN github_uuid VARCHAR(255) UNIQUE;
