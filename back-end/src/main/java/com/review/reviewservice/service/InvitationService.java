package com.review.reviewservice.service;

import com.review.reviewservice.model.entity.Invitation;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.InvitationRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
public class InvitationService {

    private final InvitationRepository invitationRepository;
    private final UserRepository userRepository;

    @Autowired
    public InvitationService(InvitationRepository invitationRepository,
                             UserRepository userRepository) {
        this.invitationRepository = invitationRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public Invitation sendInvitation(String recipientEmail, User sender) {
        String normalizedEmail = recipientEmail.trim().toLowerCase();

        if (normalizedEmail.equalsIgnoreCase(sender.getEmail())) {
            throw new IllegalArgumentException("You cannot send an invitation to yourself");
        }

        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            throw new IllegalStateException("This email address is already registered");
        }

        if (invitationRepository.existsByRecipientEmailAndStatus(
                normalizedEmail, Invitation.InvitationStatus.PENDING)) {
            throw new IllegalStateException("A pending invitation already exists for this email address");
        }

        Invitation invitation = new Invitation();
        invitation.setSender(sender);
        invitation.setSenderEmail(sender.getEmail());
        invitation.setRecipientEmail(normalizedEmail);
        invitation.setInvitationToken(UUID.randomUUID().toString());
        invitation.setStatus(Invitation.InvitationStatus.PENDING);

        invitation = invitationRepository.save(invitation);

        log.info("Invitation [id={}] created: sender={} -> recipient={}, expires={}",
                invitation.getId(), sender.getEmail(), normalizedEmail, invitation.getExpiresAt());

        return invitation;
    }


    @Transactional
    public Invitation acceptInvitation(String token, String authenticatedUserEmail) {
        Invitation invitation = invitationRepository.findByInvitationToken(token)
                .orElseThrow(() -> new IllegalArgumentException("Invalid invitation token"));

        if (!invitation.getRecipientEmail().equalsIgnoreCase(authenticatedUserEmail.trim())) {
            log.warn("Email mismatch on invite acceptance: token={}, expected={}, got={}",
                    token, invitation.getRecipientEmail(), authenticatedUserEmail);
            throw new IllegalArgumentException("This invitation does not belong to your account");
        }

        if (invitation.getStatus() == Invitation.InvitationStatus.ACCEPTED) {
            throw new IllegalStateException("This invitation has already been accepted");
        }

        if (invitation.getStatus() != Invitation.InvitationStatus.PENDING) {
            throw new IllegalStateException("This invitation is no longer valid (status: " + invitation.getStatus() + ")");
        }

        if (invitation.getExpiresAt().isBefore(LocalDateTime.now())) {
            invitation.setStatus(Invitation.InvitationStatus.EXPIRED);
            invitationRepository.save(invitation);
            throw new IllegalStateException("This invitation has expired");
        }

        invitation.setStatus(Invitation.InvitationStatus.ACCEPTED);
        invitation.setAcceptedAt(LocalDateTime.now());

        Invitation saved = invitationRepository.save(invitation);
        log.info("Invitation [id={}] accepted by {}", saved.getId(), authenticatedUserEmail);
        return saved;
    }

    @Transactional
    public void cancelInvitation(Long invitationId, User sender) {
        Invitation invitation = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new IllegalArgumentException("Invitation not found"));

        if (!invitation.getSender().getId().equals(sender.getId())) {
            throw new IllegalArgumentException("You can only cancel your own invitations");
        }

        if (invitation.getStatus() != Invitation.InvitationStatus.PENDING) {
            throw new IllegalStateException("Only pending invitations can be cancelled");
        }

        invitation.setStatus(Invitation.InvitationStatus.CANCELLED);
        invitationRepository.save(invitation);
        log.info("Invitation [id={}] cancelled by sender {}", invitationId, sender.getEmail());
    }

    @Transactional(readOnly = true)
    public List<Invitation> findPendingInvitationsBySender(User sender) {
        return invitationRepository.findBySenderAndStatus(sender, Invitation.InvitationStatus.PENDING);
    }

    @Transactional(readOnly = true)
    public List<Invitation> findPendingInvitationsByRecipient(String recipientEmail) {
        return invitationRepository.findByRecipientEmailAndStatus(
                recipientEmail.trim().toLowerCase(), Invitation.InvitationStatus.PENDING);
    }


    @Transactional
    public int expirePendingInvitations() {
        int count = invitationRepository.bulkExpirePending(LocalDateTime.now());
        if (count > 0) {
            log.info("Expired {} overdue invitations", count);
        }
        return count;
    }
}