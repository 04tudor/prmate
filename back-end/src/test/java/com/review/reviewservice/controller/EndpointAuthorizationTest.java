//package com.review.reviewservice.controller;
//
//import com.review.reviewservice.exceptions.ForbiddenException;
//import org.junit.jupiter.api.DisplayName;
//import org.junit.jupiter.api.Test;
//import org.springframework.beans.factory.annotation.Autowired;
//import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
//import org.springframework.boot.test.context.SpringBootTest;
//import org.springframework.security.test.context.support.WithMockUser;
//import org.springframework.test.context.ActiveProfiles;
//import org.springframework.test.web.servlet.MockMvc;
//
//import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
//import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
//
///**
// * Integration tests for controller endpoint authorization.
// * Verifies that users cannot access other users' data through API endpoints.
// */
//@SpringBootTest
//@AutoConfigureMockMvc
//@ActiveProfiles("test")
//@DisplayName("Endpoint Authorization Tests")
//public class EndpointAuthorizationTest {
//
//    @Autowired
//    private MockMvc mockMvc;
//
//    @Test
//    @WithMockUser(username = "userA")
//    @DisplayName("User cannot access another user's statistics via /statistics/user/{username}")
//    void testStatisticsEndpointForbidsOtherUserAccess() throws Exception {
//        mockMvc.perform(get("/statistics/user/userB"))
//                .andExpect(status().isForbidden());
//    }
//
//    @Test
//    @WithMockUser(username = "userA")
//    @DisplayName("User can access their own statistics via /statistics/user/{username}")
//    void testStatisticsEndpointAllowsOwnUserAccess() throws Exception {
//        mockMvc.perform(get("/statistics/user/userA"))
//                .andExpect(status().isOk());
//    }
//
//    @Test
//    @WithMockUser(username = "userA")
//    @DisplayName("User cannot access another user's repositories via /statistics/user/{username}/repos")
//    void testRepositoriesEndpointForbidsOtherUserAccess() throws Exception {
//        mockMvc.perform(get("/statistics/user/userB/repos"))
//                .andExpect(status().isForbidden());
//    }
//
//    @Test
//    @WithMockUser(username = "userA")
//    @DisplayName("User cannot access another user's cost statistics via /statistics/cost")
//    void testCostStatsEndpointForbidsOtherUserAccess() throws Exception {
//        mockMvc.perform(get("/statistics/cost?username=userB"))
//                .andExpect(status().isForbidden());
//    }
//
//    @Test
//    @WithMockUser(username = "userA")
//    @DisplayName("User can access their own cost statistics via /statistics/cost")
//    void testCostStatsEndpointAllowsOwnUserAccess() throws Exception {
//        mockMvc.perform(get("/statistics/cost?username=userA"))
//                .andExpect(status().isOk());
//    }
//
//    @Test
//    @DisplayName("Unauthenticated users cannot access statistics endpoints")
//    void testStatisticsEndpointRequiresAuthentication() throws Exception {
//        mockMvc.perform(get("/statistics/user/anyUser"))
//                .andExpect(status().isUnauthorized());
//    }
//
//    @Test
//    @WithMockUser(username = "userA", roles = "USER")
//    @DisplayName("Non-admin users cannot access admin endpoints")
//    void testAdminEndpointsRequireSuperAdmin() throws Exception {
//        mockMvc.perform(get("/admin/users"))
//                .andExpect(status().isForbidden());
//    }
//}
//
