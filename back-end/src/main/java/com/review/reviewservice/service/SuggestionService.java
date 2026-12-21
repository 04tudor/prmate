package com.review.reviewservice.service;

import com.review.reviewservice.dto.SuggestionCreateRequest;
import com.review.reviewservice.dto.SuggestionDto;
import com.review.reviewservice.exceptions.ResourceNotFoundException;
import com.review.reviewservice.mapper.SuggestionMapper;
import com.review.reviewservice.model.entity.Suggestion;
import com.review.reviewservice.model.entity.SuggestionVote;
import com.review.reviewservice.model.entity.SuggestionVote.VoteType;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.SuggestionRepository;
import com.review.reviewservice.model.repository.SuggestionVoteRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class SuggestionService {

    private final SuggestionRepository suggestionRepository;
    private final SuggestionVoteRepository voteRepository;
    private final UserRepository userRepository;
    private final SuggestionMapper suggestionMapper;

    public SuggestionDto createSuggestion(String username, SuggestionCreateRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + username));

        Suggestion suggestion = new Suggestion();
        suggestion.setUser(user);
        suggestion.setTitle(request.title().trim());
        suggestion.setContent(request.content().trim());

        Suggestion savedSuggestion = suggestionRepository.save(suggestion);
        return mapToDto(savedSuggestion, username);
    }

    public Map<String, Object> getSuggestions(int page, int size, String currentUsername) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Suggestion> suggestionPage = suggestionRepository.findAll(pageable);

        Map<String, Object> response = new HashMap<>();
        response.put("content", suggestionPage.getContent().stream()
                .map(suggestion -> mapToDto(suggestion, currentUsername))
                .toList());
        response.put("currentPage", suggestionPage.getNumber());
        response.put("totalPages", suggestionPage.getTotalPages());
        response.put("totalElements", suggestionPage.getTotalElements());
        response.put("hasNext", suggestionPage.hasNext());
        response.put("hasPrevious", suggestionPage.hasPrevious());
        response.put("pageSize", suggestionPage.getSize());
        return response;
    }

    @Transactional
    public SuggestionDto vote(Long suggestionId, String username, VoteType voteType) {
        Suggestion suggestion = suggestionRepository.findById(suggestionId)
                .orElseThrow(() -> new ResourceNotFoundException("Suggestion not found: " + suggestionId));

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + username));

        Optional<SuggestionVote> existing = voteRepository.findBySuggestionAndUser(suggestion, user);

        if (existing.isPresent()) {
            SuggestionVote vote = existing.get();
            if (vote.getVoteType() == voteType) {
                voteRepository.delete(vote);
            } else {
                vote.setVoteType(voteType);
                voteRepository.save(vote);
            }
        } else {
            SuggestionVote vote = new SuggestionVote();
            vote.setSuggestion(suggestion);
            vote.setUser(user);
            vote.setVoteType(voteType);
            voteRepository.save(vote);
        }

        return mapToDto(suggestion, username);
    }

    private SuggestionDto mapToDto(Suggestion suggestion, String currentUsername) {
        User author = suggestion.getUser();
        boolean ownSuggestion = currentUsername != null && currentUsername.equals(author.getUsername());

        long likeCount = voteRepository.countBySuggestionAndVoteType(suggestion, VoteType.LIKE);
        long dislikeCount = voteRepository.countBySuggestionAndVoteType(suggestion, VoteType.DISLIKE);

        VoteType currentUserVote = null;
        if (currentUsername != null) {
            userRepository.findByUsername(currentUsername)
                    .ifPresent(currentUser ->
                            voteRepository.findBySuggestionAndUser(suggestion, currentUser)
                                    .map(SuggestionVote::getVoteType)
                    );
            User currentUser = userRepository.findByUsername(currentUsername).orElse(null);
            if (currentUser != null) {
                currentUserVote = voteRepository.findBySuggestionAndUser(suggestion, currentUser)
                        .map(SuggestionVote::getVoteType)
                        .orElse(null);
            }
        }

        return suggestionMapper.toDto(suggestion, ownSuggestion, likeCount, dislikeCount, currentUserVote);
    }
}