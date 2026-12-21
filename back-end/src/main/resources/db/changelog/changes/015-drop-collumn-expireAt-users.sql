--liquibase formatted sql
--changeset coretchi:015-drop-columns-access-token-expireAt-users

ALTER TABLE users
DROP COLUMN IF EXISTS access_token,
    DROP COLUMN IF EXISTS token_expires_at;