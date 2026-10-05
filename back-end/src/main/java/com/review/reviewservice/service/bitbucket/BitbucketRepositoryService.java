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
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 *  permissions, branches, and repository metadata.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketRepositoryService {

    private final BitbucketApiClient apiClient;

    public List<RepositoryPermissionDto> getUserRepositoryPermissions(String username) {
        String accessToken = apiClient.getFreshAccessToken(username);
        HttpHeaders headers = apiClient.createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        try {
            Set<String> workspaceSlugs = getWorkspaceSlugs(username, request);
            Map<String, RepositoryPermissionDto> repositoriesById = new LinkedHashMap<>();

            for (String workspaceSlug : workspaceSlugs) {
                addWorkspaceRepositoryPermissions(workspaceSlug, request, repositoriesById);
            }

            return new ArrayList<>(repositoriesById.values());
        } catch (BitbucketPermissionsUnavailableException e) {
            throw e;
        } catch (HttpClientErrorException e) {
            log.warn("Bitbucket repository permissions request failed for user {} with status {}: {}",
                    username, e.getStatusCode(), e.getResponseBodyAsString());
            throw new BitbucketPermissionsUnavailableException(
                    "Bitbucket repository permissions are not accessible", e);
        } catch (Exception e) {
            log.error("Failed to fetch repository permissions for {}: {}", username, e.getMessage(), e);
            throw new BitbucketPermissionsUnavailableException(
                    "Failed to fetch complete Bitbucket repository permissions", e);
        }
    }

    private Set<String> getWorkspaceSlugs(String username, HttpEntity<Void> request) {
        Set<String> workspaceSlugs = new LinkedHashSet<>();
        String url = apiClient.getApiUrl() + "/user/workspaces?pagelen=100";

        while (url != null) {
            ResponseEntity<String> response = apiClient.exchange(URI.create(url), HttpMethod.GET, request);
            JsonNode root = parsePaginatedResponse(response.getBody(), "workspace");
            JsonNode values = root.get("values");

            for (JsonNode workspaceAccess : values) {
                JsonNode workspace = workspaceAccess.path("workspace");
                String slug = workspace.path("slug").asText(null);
                if (slug == null || slug.isBlank()) {
                    throw malformedResponse("workspace entry is missing workspace.slug");
                }
                workspaceSlugs.add(slug);
            }

            url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
        }

        if (workspaceSlugs.isEmpty()) {
            log.warn("No Bitbucket workspaces found for user {}", username);
        }

        return workspaceSlugs;
    }

    private void addWorkspaceRepositoryPermissions(
            String workspaceSlug,
            HttpEntity<Void> request,
            Map<String, RepositoryPermissionDto> repositoriesById) {

        String url = String.format(
                "%s/user/workspaces/%s/permissions/repositories?pagelen=100",
                apiClient.getApiUrl(),
                encodePathSegment(workspaceSlug)
        );

        while (url != null) {
            ResponseEntity<String> response = apiClient.exchange(URI.create(url), HttpMethod.GET, request);
            JsonNode root = parsePaginatedResponse(response.getBody(), "repository permission");

            for (JsonNode permissionNode : root.get("values")) {
                JsonNode repository = permissionNode.path("repository");
                String fullName = repository.path("full_name").asText(null);
                String uuid = repository.path("uuid").asText(null);
                String name = repository.path("name").asText(null);
                String permission = permissionNode.path("permission").asText(null);

                if (isBlank(fullName) || isBlank(uuid) || isBlank(name) || isBlank(permission)) {
                    throw malformedResponse("repository permission entry is incomplete");
                }

                repositoriesById.putIfAbsent(uuid, new RepositoryPermissionDto(
                        fullName,
                        uuid,
                        name,
                        permission
                ));
            }

            url = root.hasNonNull("next") ? root.path("next").asText(null) : null;
        }
    }

    private JsonNode parsePaginatedResponse(String body, String resourceName) {
        JsonNode root = apiClient.parseJson(body);
        if (root == null || !root.isObject() || !root.has("values") || !root.get("values").isArray()) {
            throw malformedResponse(resourceName + " response is missing the values array");
        }
        return root;
    }

    private BitbucketPermissionsUnavailableException malformedResponse(String detail) {
        return new BitbucketPermissionsUnavailableException("Malformed Bitbucket API response: " + detail);
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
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