--liquibase formatted sql
--changeset coretchi:021-create-request-audit-table

CREATE TABLE IF NOT EXISTS request_audit (
                                             id              BIGSERIAL                   PRIMARY KEY,
                                             method          VARCHAR(10)                 NOT NULL,
    path            VARCHAR(2048)               NOT NULL,
    query_string    VARCHAR(2048),
    remote_addr     VARCHAR(45)                 NOT NULL,
    username        VARCHAR(255),
    status          INTEGER                     NOT NULL,
    duration_ms     BIGINT                      NOT NULL,
    request_body    JSONB,
    response_body   JSONB,
    created_at      TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

CREATE INDEX IF NOT EXISTS idx_request_audit_created_at ON request_audit (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_request_audit_username    ON request_audit (username);
CREATE INDEX IF NOT EXISTS idx_request_audit_status      ON request_audit (status);
CREATE INDEX IF NOT EXISTS idx_request_audit_method      ON request_audit (method);