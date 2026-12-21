package com.review.reviewservice.controller;

import com.review.reviewservice.model.entity.Invitation;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.service.InvitationService;
import com.review.reviewservice.util.AuthenticationHelper;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/invitations")
@Validated
public class InvitationController {

    private final InvitationService invitationService;
    private final AuthenticationHelper authHelper;
    private final UserRepository userRepository;

    public InvitationController(InvitationService invitationService,
                                AuthenticationHelper authHelper,
                                UserRepository userRepository) {
        this.invitationService = invitationService;
        this.authHelper = authHelper;
        this.userRepository = userRepository;
    }


    @PostMapping("/send")
    public ResponseEntity<Map<String, Object>> sendInvitation(
            @RequestBody @Validated InvitationRequest request,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        if (oauthUser == null) {
            return unauthorized("You must be logged in to send invitations");
        }

        try {
            User currentUser = resolveCurrentUser(oauthUser);
            Invitation invitation = invitationService.sendInvitation(request.getRecipientEmail(), currentUser);

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Invitation sent successfully");
            response.put("invitationId", invitation.getId());
            response.put("recipientEmail", invitation.getRecipientEmail());
            response.put("status", invitation.getStatus());
            response.put("expiresAt", invitation.getExpiresAt());
            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException | IllegalStateException e) {
            log.warn("Failed to send invitation: {}", e.getMessage());
            return badRequest(e.getMessage());
        } catch (Exception e) {
            log.error("Unexpected error sending invitation", e);
            return serverError("Failed to send invitation. Please try again later.");
        }
    }


    @PostMapping("/accept/{token}")
    public ResponseEntity<Map<String, Object>> acceptInvitation(
            @PathVariable String token,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        if (oauthUser == null) {
            return unauthorized("You must be logged in to accept an invitation");
        }

        try {
            User currentUser = resolveCurrentUser(oauthUser);
            Invitation invitation = invitationService.acceptInvitation(token, currentUser.getEmail());

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Invitation accepted successfully");
            response.put("invitationId", invitation.getId());
            response.put("senderEmail", invitation.getSenderEmail());
            response.put("acceptedAt", invitation.getAcceptedAt());
            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException | IllegalStateException e) {
            log.warn("Failed to accept invitation: {}", e.getMessage());
            return badRequest(e.getMessage());
        } catch (Exception e) {
            log.error("Unexpected error accepting invitation", e);
            return serverError("Failed to accept invitation. Please try again later.");
        }
    }


    @PostMapping("/cancel/{invitationId}")
    public ResponseEntity<Map<String, Object>> cancelInvitation(
            @PathVariable Long invitationId,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        if (oauthUser == null) {
            return unauthorized("You must be logged in to cancel an invitation");
        }

        try {
            User currentUser = resolveCurrentUser(oauthUser);
            invitationService.cancelInvitation(invitationId, currentUser);

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("message", "Invitation cancelled successfully");
            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException | IllegalStateException e) {
            log.warn("Failed to cancel invitation: {}", e.getMessage());
            return badRequest(e.getMessage());
        } catch (Exception e) {
            log.error("Unexpected error cancelling invitation", e);
            return serverError("Failed to cancel invitation. Please try again later.");
        }
    }

    @GetMapping("/my-sent")
    public ResponseEntity<Map<String, Object>> getMySentInvitations(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        if (oauthUser == null) {
            return unauthorized("You must be logged in");
        }

        try {
            User currentUser = resolveCurrentUser(oauthUser);
            List<Invitation> invitations = invitationService.findPendingInvitationsBySender(currentUser);

            List<Map<String, Object>> safeList = invitations.stream().map(inv -> {
                Map<String, Object> item = new HashMap<>();
                item.put("id", inv.getId());
                item.put("recipientEmail", inv.getRecipientEmail());
                item.put("status", inv.getStatus());
                item.put("createdAt", inv.getCreatedAt());
                item.put("expiresAt", inv.getExpiresAt());
                return item;
            }).toList();

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("invitations", safeList);
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            log.error("Error fetching sent invitations", e);
            return serverError("Failed to fetch invitations");
        }
    }


    @GetMapping("/check")
    public ResponseEntity<Map<String, Object>> checkMyInvitationStatus(
            @AuthenticationPrincipal OAuth2User oauthUser) {

        if (oauthUser == null) {
            return unauthorized("You must be logged in");
        }

        try {
            User currentUser = resolveCurrentUser(oauthUser);
            List<Invitation> invitations = invitationService
                    .findPendingInvitationsByRecipient(currentUser.getEmail());

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("hasPendingInvitation", !invitations.isEmpty());
            response.put("invitationCount", invitations.size());
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            log.error("Error checking invitation status", e);
            return serverError("Failed to check invitation status");
        }
    }


    private User resolveCurrentUser(OAuth2User oauthUser) {
        String username = authHelper.getCurrentUsername(oauthUser);
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found: " + username));
    }

    private ResponseEntity<Map<String, Object>> badRequest(String error) {
        return ResponseEntity.badRequest().body(errorBody(error));
    }

    private ResponseEntity<Map<String, Object>> unauthorized(String error) {
        return ResponseEntity.status(401).body(errorBody(error));
    }

    private ResponseEntity<Map<String, Object>> serverError(String error) {
        return ResponseEntity.internalServerError().body(errorBody(error));
    }

    private Map<String, Object> errorBody(String error) {
        Map<String, Object> body = new HashMap<>();
        body.put("success", false);
        body.put("error", error);
        return body;
    }

    public static class InvitationRequest {
        @NotBlank(message = "Recipient email is required")
        @Email(message = "Invalid email format")
        private String recipientEmail;

        public String getRecipientEmail() { return recipientEmail; }
        public void setRecipientEmail(String recipientEmail) { this.recipientEmail = recipientEmail; }
    }
}