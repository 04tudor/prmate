package com.review.reviewservice.controller;

import com.review.reviewservice.dto.UserDto;
import com.review.reviewservice.service.UserService;
import com.review.reviewservice.util.AuthenticationHelper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin")
@PreAuthorize("hasRole('SUPER_ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final UserService userService;
    private final AuthenticationHelper authHelper;


    @GetMapping("/users")
    public ResponseEntity<Map<String, Object>> getAllUsers(
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String username = authHelper.getCurrentUsername(oauthUser);

        List<UserDto> users = userService.getAllUsers();

        return ResponseEntity.ok(Map.of(
                "users", users,
                "total", users.size(),
                "requestedBy", username
        ));
    }


    @PostMapping("/users/{userId}/grant-super-admin")
    public ResponseEntity<Map<String, Object>> grantSuperAdminRole(
            @PathVariable Long userId,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String adminUsername = authHelper.getCurrentUsername(oauthUser);

        UserDto updatedUser = userService.grantSuperAdminRole(userId, adminUsername);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Super admin role granted successfully",
                "user", updatedUser,
                "grantedBy", adminUsername
        ));
    }


    @PostMapping("/users/{userId}/revoke-super-admin")
    public ResponseEntity<Map<String, Object>> revokeSuperAdminRole(
            @PathVariable Long userId,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String adminUsername = authHelper.getCurrentUsername(oauthUser);

        UserDto updatedUser = userService.revokeSuperAdminRole(userId, adminUsername);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Super admin role revoked successfully",
                "user", updatedUser,
                "revokedBy", adminUsername
        ));
    }


    @DeleteMapping("/users/{userId}")
    public ResponseEntity<Map<String, Object>> deleteUser(
            @PathVariable Long userId,
            @AuthenticationPrincipal OAuth2User oauthUser) {
        String adminUsername = authHelper.getCurrentUsername(oauthUser);

        userService.deleteUser(userId, adminUsername);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "User deleted successfully",
                "userId", userId,
                "deletedBy", adminUsername
        ));
    }



    @GetMapping("/users/{userId}")
    public ResponseEntity<UserDto> getUserById(
            @PathVariable Long userId,
            @AuthenticationPrincipal OAuth2User oauthUser) {

        authHelper.getCurrentUsername(oauthUser);

        UserDto user = userService.getUserById(userId);

        return ResponseEntity.ok(user);
    }
}