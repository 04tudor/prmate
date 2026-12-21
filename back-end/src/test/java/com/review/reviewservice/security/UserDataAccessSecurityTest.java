//package com.review.reviewservice.security;
//
//import com.review.reviewservice.exceptions.ForbiddenException;
//import com.review.reviewservice.model.entity.User;
//import com.review.reviewservice.model.entity.RepositoryEntity;
//import com.review.reviewservice.model.entity.Feedback;
//import com.review.reviewservice.service.FeedbackService;
//import com.review.reviewservice.service.StatisticsService;
//import com.review.reviewservice.util.AuthorizationHelper;
//import org.junit.jupiter.api.DisplayName;
//import org.junit.jupiter.api.Test;
//import org.springframework.beans.factory.annotation.Autowired;
//import org.springframework.boot.test.context.SpringBootTest;
//import org.springframework.test.context.ActiveProfiles;
//
//import static org.junit.jupiter.api.Assertions.*;
//
///**
// * Security tests to verify user data isolation and authorization checks.
// * These tests ensure that one user cannot access another user's data.
// */
//@SpringBootTest
//@ActiveProfiles("test")
//@DisplayName("User Data Access Security Tests")
//public class UserDataAccessSecurityTest {
//
//    @Autowired
//    private AuthorizationHelper authorizationHelper;
//
//    @Autowired
//    private FeedbackService feedbackService;
//
//    @Autowired
//    private StatisticsService statisticsService;
//
//    @Test
//    @DisplayName("Should throw ForbiddenException when user tries to access another user's statistics")
//    void testCannotAccessOtherUserStatistics() {
//        String userA = "userA";
//        String userB = "userB";
//
//        assertThrows(ForbiddenException.class, () -> {
//            authorizationHelper.requireSameUser(userA, userB);
//        }, "Should throw ForbiddenException when accessing other user's data");
//    }
//
//    @Test
//    @DisplayName("Should allow user to access their own statistics")
//    void testCanAccessOwnStatistics() {
//        String userA = "userA";
//
//        assertDoesNotThrow(() -> {
//            authorizationHelper.requireSameUser(userA, userA);
//        }, "Should not throw exception when accessing own data");
//    }
//
//    @Test
//    @DisplayName("Should throw ForbiddenException when user tries to perform action on another user's account")
//    void testCannotPerformActionOnOtherAccount() {
//        String userA = "userA";
//        String userB = "userB";
//
//        assertThrows(ForbiddenException.class, () -> {
//            authorizationHelper.requireNotSameUser(userA, userB);
//        }, "Should throw ForbiddenException when trying to perform action on different user's account");
//    }
//
//    @Test
//    @DisplayName("Should throw ForbiddenException when user tries to delete their own account")
//    void testCannotDeleteOwnAccount() {
//        String userA = "userA";
//
//        assertThrows(ForbiddenException.class, () -> {
//            authorizationHelper.requireNotSameUser(userA, userA);
//        }, "Should prevent user from performing self-actions");
//    }
//
//    @Test
//    @DisplayName("Should verify ownership of resources with detailed logging")
//    void testResourceOwnershipVerification() {
//        User ownerA = new User();
//        ownerA.setUsername("userA");
//        ownerA.setId(1L);
//
//        User ownerB = new User();
//        ownerB.setUsername("userB");
//        ownerB.setId(2L);
//
//        User currentUser = ownerA;
//
//        // Should pass when user is the owner
//        assertDoesNotThrow(() -> {
//            authorizationHelper.requireOwnership(currentUser, ownerA, "repository");
//        });
//
//        // Should fail when user is not the owner
//        assertThrows(ForbiddenException.class, () -> {
//            authorizationHelper.requireOwnership(currentUser, ownerB, "repository");
//        });
//    }
//
//    @Test
//    @DisplayName("Should validate operation-specific authorization")
//    void testOperationSpecificAuthorization() {
//        String userA = "userA";
//        String userB = "userB";
//
//        // User A should not be able to view stats for User B
//        assertThrows(ForbiddenException.class, () -> {
//            authorizationHelper.requireSameUserForOperation(userA, userB, "view statistics");
//        });
//
//        // User A should be able to view their own stats
//        assertDoesNotThrow(() -> {
//            authorizationHelper.requireSameUserForOperation(userA, userA, "view statistics");
//        });
//    }
//}
//
