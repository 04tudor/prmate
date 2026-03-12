package com.review.reviewservice.util;

import com.review.reviewservice.exceptions.ForbiddenException;
import com.review.reviewservice.model.entity.User;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Utility class for checking authorization and data ownership.
 * Provides reusable methods for verifying user permissions.
 */
@Slf4j
@Component
public class AuthorizationHelper {

    public void requireSameUser(String currentUsername, String targetUsername) {
        if (!currentUsername.equals(targetUsername)) {
            log.warn("SECURITY: User {} attempted to access data for user {}", currentUsername, targetUsername);
            throw new ForbiddenException("You can only access your own data");
        }
    }


    public void requireOwnership(User currentUser, User resourceOwner, String resourceType) {
        if (!currentUser.equals(resourceOwner)) {
            log.warn("SECURITY: User {} attempted to access {} owned by user {}",
                    currentUser.getUsername(), resourceType, resourceOwner.getUsername());
            throw new ForbiddenException("You are not authorized to access this " + resourceType);
        }
    }


    public void requireNotSameUser(String currentUsername, String targetUsername) {
        if (currentUsername.equals(targetUsername)) {
            log.warn("SECURITY: User {} attempted forbidden self-action on their own account", currentUsername);
            throw new ForbiddenException("You cannot perform this action on your own account");
        }
    }


    public void requireSameUserForOperation(String currentUsername, String targetUsername, String operationType) {
        if (!currentUsername.equals(targetUsername)) {
            log.warn("SECURITY: Unauthorized {} attempt by user {} on account {}",
                    operationType, currentUsername, targetUsername);
            throw new ForbiddenException("You can only " + operationType + " your own account");
        }
    }
}

