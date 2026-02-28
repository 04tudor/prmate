--liquibase formatted sql
--changeset coretchi:028-add-label-column-aiModel-table
ALTER TABLE ai_models ADD COLUMN label VARCHAR(255) NOT NULL DEFAULT 'DEFAULT';

