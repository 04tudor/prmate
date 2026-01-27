--liquibase formatted sql
--changeset coretchi:016-create-oauth2_authorized_client

CREATE TABLE oauth2_authorized_client (
                                          client_registration_id varchar(100) NOT NULL,
                                          principal_name varchar(200) NOT NULL,
                                          access_token_type varchar(100) NOT NULL,
                                          access_token_value bytea NOT NULL,
                                          access_token_scopes varchar(1000),
                                          access_token_issued_at timestamp NOT NULL,
                                          access_token_expires_at timestamp NOT NULL,
                                          access_token_metadata bytea,
                                          refresh_token_value bytea,
                                          refresh_token_issued_at timestamp,
                                          created_at timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
                                          PRIMARY KEY (client_registration_id, principal_name)
);