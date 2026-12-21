--liquibase formatted sql

--changeset coretchi:035-create-invitations-table
CREATE TABLE invitations (
    id BIGSERIAL PRIMARY KEY,
    sender_id BIGINT NOT NULL,
    sender_email VARCHAR(200) NOT NULL,
    recipient_email VARCHAR(200) NOT NULL,
    invitation_token VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    accepted_at TIMESTAMP,
    CONSTRAINT fk_invitations_sender FOREIGN KEY(sender_id) REFERENCES users(id),
    CONSTRAINT chk_invitations_status CHECK (status IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'CANCELLED'))
);

