-- liquibase formatted sql

-- changeset coretchi:020-update-repositories-table
ALTER TABLE repositories
    ALTER COLUMN review_aspects DROP DEFAULT;

ALTER TABLE repositories
ALTER COLUMN review_aspects TYPE jsonb
    USING to_jsonb(string_to_array(review_aspects, ','));


ALTER TABLE repositories
DROP COLUMN IF EXISTS description;