package com.review.reviewservice.model.repository;

import com.review.reviewservice.model.entity.Invitation;
import com.review.reviewservice.model.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface InvitationRepository extends JpaRepository<Invitation, Long> {

    Optional<Invitation> findByInvitationToken(String invitationToken);

    List<Invitation> findByRecipientEmailAndStatus(String recipientEmail, Invitation.InvitationStatus status);

    List<Invitation> findBySenderAndStatus(User sender, Invitation.InvitationStatus status);

    @Query("SELECT i FROM Invitation i WHERE i.status = :status AND i.expiresAt < :now")
    List<Invitation> findByStatusAndExpiresAtBefore(
            @Param("status") Invitation.InvitationStatus status,
            @Param("now") LocalDateTime now
    );

    boolean existsByRecipientEmailAndStatus(String recipientEmail, Invitation.InvitationStatus status);

    @Modifying
    @Query("UPDATE Invitation i SET i.status = 'EXPIRED' WHERE i.status = 'PENDING' AND i.expiresAt < :now")
    int bulkExpirePending(@Param("now") LocalDateTime now);
}