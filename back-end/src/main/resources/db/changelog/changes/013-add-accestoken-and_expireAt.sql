--liquibase formatted sql
--changeset CoretchiTudor:015-add-accestoken-and_expireAt
ALTER TABLE users
    ADD COLUMN access_token TEXT;

ALTER TABLE users
    ADD COLUMN token_expires_at TIMESTAMP;