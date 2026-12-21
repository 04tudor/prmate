--liquibase formatted sql
--changeset coretchi:038-add-inline-comments-enabled-to-repositories

ALTER TABLE repositories
    ADD COLUMN inline_comments_enabled BOOLEAN NOT NULL DEFAULT TRUE;

