-- liquibase formatted sql
-- changeset coretchi:034-dropt-constraint-notnull-bitbucketuuid.sql
ALTER TABLE users ALTER COLUMN bitbucket_uuid DROP NOT NULL;
ALTER TABLE users ALTER COLUMN github_uuid DROP NOT NULL;