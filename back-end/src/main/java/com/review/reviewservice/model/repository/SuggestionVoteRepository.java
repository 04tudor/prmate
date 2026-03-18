package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.Suggestion;
import com.review.reviewservice.model.entity.SuggestionVote;
import com.review.reviewservice.model.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface SuggestionVoteRepository extends JpaRepository<SuggestionVote, Long> {

    Optional<SuggestionVote> findBySuggestionAndUser(Suggestion suggestion, User user);

    long countBySuggestionAndVoteType(Suggestion suggestion, SuggestionVote.VoteType voteType);
}