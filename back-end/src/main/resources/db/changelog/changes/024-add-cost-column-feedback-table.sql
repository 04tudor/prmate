--liquibase formatted sql
--changeset coretchi:023-add-cost-collumn-feedback-table

ALTER TABLE feedback
    ADD COLUMN cost DECIMAL(10, 6);
