--liquibase formatted sql
--changeset coretchi:025-add-status-column-feedback-table

ALTER TABLE feedback
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'COMPLETED';

UPDATE feedback SET status = 'COMPLETED' WHERE status IS NULL;

