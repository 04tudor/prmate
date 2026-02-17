package com.review.reviewservice.service.bitbucket;

import com.fasterxml.jackson.databind.JsonNode;
import com.review.reviewservice.dto.RepositoryPermissionDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;

/**
 *  permissions, branches, and repository metadata.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketRepositoryService {

    private final BitbucketApiClient apiClient;

    public List<RepositoryPermissionDto> getUserRepositoryPermissions(String username) {
        List<RepositoryPermissionDto> repos = new ArrayList<>();
        String url = apiClient.getApiUrl() + "/user/permissions/repositories?pagelen=100";

        String accessToken = apiClient.getFreshAccessToken(username);
        HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        try {
            while (url != null) {
                ResponseEntity<String> response = apiClient.exchange(
                        URI.create(url), HttpMethod.GET, request);

                JsonNode root = apiClient.parseJson(response.getBody());
                JsonNode values = root.path("values");

                if (values.isArray()) {
                    for (JsonNode val : values) {
                        JsonNode repoNode = val.path("repository");
                        if (!repoNode.isMissingNode()) {
                            repos.add(new RepositoryPermissionDto(
                                    repoNode.path("full_name").asText(),
                                    repoNode.path("uuid").asText(),
                                    repoNode.path("name").asText(),
                                    val.path("permission").asText()
                            ));
                        }
                    }
                }

                url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
            }
        } catch (Exception e) {
            log.error("Failed to fetch repository permissions for {}: {}", username, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch user repository permissions", e);
        }

        return repos;
    }

    public List<String> getRepositoryBranches(String repoFullName, String username) {
        List<String> branches = new ArrayList<>();

        try {
            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            String url = String.format("%s/repositories/%s/refs/branches?pagelen=100",
                    apiClient.getApiUrl(), repoFullName);

            log.info("Fetching branches from repository {}", repoFullName);

            while (url != null) {
                ResponseEntity<String> response = apiClient.exchange(
                        URI.create(url), HttpMethod.GET, request);

                JsonNode root = apiClient.parseJson(response.getBody());
                JsonNode values = root.path("values");

                if (values.isArray()) {
                    for (JsonNode branch : values) {
                        String branchName = branch.path("name").asText();
                        if (branchName != null && !branchName.isBlank()) {
                            branches.add(branchName);
                        }
                    }
                }

                url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
            }

            log.info("Fetched {} branches from repository {}", branches.size(), repoFullName);

        } catch (Exception e) {
            log.error("Error fetching branches for {}: {}", repoFullName, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch repository branches", e);
        }

        return branches;
    }

    public String getDefaultBranch(String repoFullName, String username) {
        try {
            String url = String.format("%s/repositories/%s", apiClient.getApiUrl(), repoFullName);
            String response = apiClient.get(url, username);
            JsonNode root = apiClient.parseJson(response);
            JsonNode mainBranch = root.path("mainbranch").path("name");

            if (!mainBranch.isMissingNode()) {
                return mainBranch.asText();
            }

            return "main";
        } catch (Exception e) {
            log.warn("Could not determine default branch for {}, using 'main': {}", repoFullName, e.getMessage());
            return "main";
        }
    }
}