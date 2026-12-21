-- liquibase formatted sql
-- changeset coretchi:032-create-suggestion-votes-table
CREATE TABLE suggestion_votes (
                                  id BIGSERIAL PRIMARY KEY,
                                  suggestion_id BIGINT NOT NULL,
                                  user_id BIGINT NOT NULL,
                                  vote_type VARCHAR(10) NOT NULL,
                                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                  CONSTRAINT fk_suggestion_votes_suggestion FOREIGN KEY (suggestion_id) REFERENCES suggestions(id) ON DELETE CASCADE,
                                  CONSTRAINT fk_suggestion_votes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                                  CONSTRAINT uq_suggestion_votes_user UNIQUE (suggestion_id, user_id),
                                  CONSTRAINT chk_vote_type CHECK (vote_type IN ('LIKE', 'DISLIKE'))
);

CREATE INDEX idx_suggestion_votes_suggestion_id ON suggestion_votes(suggestion_id);
CREATE INDEX idx_suggestion_votes_user_id ON suggestion_votes(user_id);