--liquibase formatted sql
--changeset antonrotaru:010-webhook-token-active-flag
ALTER TABLE webhook_token
    ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE webhook_token
    DROP COLUMN IF EXISTS used;