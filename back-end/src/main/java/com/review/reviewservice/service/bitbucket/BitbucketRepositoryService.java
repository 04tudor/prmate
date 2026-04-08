package com.review.reviewservice.service.bitbucket;

import com.fasterxml.jackson.databind.JsonNode;
import com.review.reviewservice.dto.RepositoryPermissionDto;
import com.review.reviewservice.exceptions.BitbucketPermissionsUnavailableException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.LinkedHashSet;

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
        String accessToken = apiClient.getFreshAccessToken(username);
        HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        try {
            Set<String> workspaceSlugs = getWorkspaceSlugs(username, request);
            int inaccessibleWorkspaceCount = 0;
            int deprecatedWorkspaceCount = 0;

            for (String workspaceSlug : workspaceSlugs) {
                String url = String.format(
                        "%s/repositories/%s?role=member&pagelen=100",
                        apiClient.getApiUrl(),
                        encodePathSegment(workspaceSlug)
                );

                try {
                    while (url != null) {
                        ResponseEntity<String> response = apiClient.exchange(
                                URI.create(url), HttpMethod.GET, request);

                        JsonNode root = apiClient.parseJson(response.getBody());
                        JsonNode values = root.path("values");

                        if (values.isArray()) {
                            for (JsonNode repoNode : values) {
                                if (!repoNode.isMissingNode()) {
                                    repos.add(new RepositoryPermissionDto(
                                            repoNode.path("full_name").asText(),
                                            repoNode.path("uuid").asText(),
                                            repoNode.path("name").asText(),
                                            "member"
                                    ));
                                }
                            }
                        }

                        url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
                    }
                } catch (HttpClientErrorException.Forbidden e) {
                    inaccessibleWorkspaceCount++;
                    log.warn("Bitbucket repository listing denied for user {} in workspace {}: {}",
                            username, workspaceSlug, e.getResponseBodyAsString());
                } catch (HttpClientErrorException.Gone e) {
                    deprecatedWorkspaceCount++;
                    log.warn("Bitbucket repository listing endpoint unavailable for user {} in workspace {}: {}",
                            username, workspaceSlug, e.getResponseBodyAsString());
                }
            }

            if (inaccessibleWorkspaceCount > 0 || deprecatedWorkspaceCount > 0) {
                throw new BitbucketPermissionsUnavailableException(
                        "Bitbucket repository permissions are incomplete for one or more workspaces"
                );
            }
        } catch (BitbucketPermissionsUnavailableException e) {
            throw e;
        } catch (HttpClientErrorException.Forbidden e) {
            log.warn("Bitbucket repository permissions denied for user {}: {}", username, e.getResponseBodyAsString());
            throw new BitbucketPermissionsUnavailableException("Bitbucket repository permissions are not accessible", e);
        } catch (HttpClientErrorException.Gone e) {
            log.warn("Bitbucket permissions endpoint unavailable for user {}: {}", username, e.getResponseBodyAsString());
            throw new BitbucketPermissionsUnavailableException("Bitbucket repository permissions endpoint is unavailable", e);
        } catch (Exception e) {
            log.error("Failed to fetch repository permissions for {}: {}", username, e.getMessage(), e);
            throw new RuntimeException("Failed to fetch user repository permissions", e);
        }

        return repos;
    }

    private Set<String> getWorkspaceSlugs(String username, HttpEntity<Void> request) {
        Set<String> workspaceSlugs = new LinkedHashSet<>();
        String url = apiClient.getApiUrl() + "/workspaces?pagelen=100";

        while (url != null) {
            ResponseEntity<String> response = apiClient.exchange(URI.create(url), HttpMethod.GET, request);
            JsonNode root = apiClient.parseJson(response.getBody());
            JsonNode values = root.path("values");

            if (values.isArray()) {
                for (JsonNode workspace : values) {
                    String slug = workspace.path("slug").asText(null);
                    if (slug != null && !slug.isBlank()) {
                        workspaceSlugs.add(slug);
                    }
                }
            }

            url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
        }

        if (workspaceSlugs.isEmpty()) {
            log.warn("No Bitbucket workspaces found for user {}", username);
        }

        return workspaceSlugs;
    }

    public List<String> getRepositoryBranches(String repoFullName, String username) {
        List<String> branches = new ArrayList<>();

        try {
            String accessToken = apiClient.getFreshAccessToken(username);
            HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            String url = String.format("%s/repositories/%s/refs/branches?pagelen=100",
                    apiClient.getApiUrl(), repoFullName);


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

    private String encodePathSegment(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}