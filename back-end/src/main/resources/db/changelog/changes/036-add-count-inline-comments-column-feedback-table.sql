--liquibase formatted sql
--changeset coretchi:add-count-inline-comments-column-feedback-table
ALTER TABLE feedback ADD COLUMN count_inline_comments INT DEFAULT 0;
