package com.review.reviewservice.service.bitbucket;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.review.reviewservice.config.BitbucketProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.security.oauth2.client.OAuth2AuthorizeRequest;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientManager;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.util.List;
import java.util.Map;

/**
 *  authentication, HTTP requests, and response parsing.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BitbucketApiClient {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final BitbucketProperties properties;
    private final OAuth2AuthorizedClientManager authorizedClientManager;

    public String getFreshAccessToken(String username) {
        OAuth2AuthorizeRequest authorizeRequest = OAuth2AuthorizeRequest
                .withClientRegistrationId("bitbucket-login")
                .principal(username)
                .build();

        OAuth2AuthorizedClient authorizedClient = authorizedClientManager.authorize(authorizeRequest);

        if (authorizedClient == null || authorizedClient.getAccessToken() == null) {
            throw new IllegalStateException("No valid Bitbucket token for user: " + username);
        }

        return authorizedClient.getAccessToken().getTokenValue();
    }

    public HttpHeaders createAuthHeaders(String accessToken) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        return headers;
    }

    public String get(String url, String username) {
        try {
            String accessToken = getFreshAccessToken(username);
            HttpHeaders headers = createAuthHeaders(accessToken);
            HttpEntity<Void> request = new HttpEntity<>(headers);

            ResponseEntity<String> response = restTemplate.exchange(
                    url, HttpMethod.GET, request, String.class);

            return response.getBody();
        } catch (Exception e) {
            log.error("Error calling Bitbucket GET {}: {}", url, e.getMessage(), e);
            throw new RuntimeException("Bitbucket API GET failed", e);
        }
    }

    public void post(String url, Map<String, Object> body, String username) {
        try {
            String accessToken = getFreshAccessToken(username);
            postWithAccessToken(url, body, accessToken);
        } catch (Exception e) {
            log.error("Error posting to Bitbucket API {}: {}", url, e.getMessage(), e);
            throw new RuntimeException("Bitbucket API POST failed", e);
        }
    }

    public void postWithAccessToken(String url, Map<String, Object> body, String accessToken) {
        try {
            HttpHeaders headers = createAuthHeaders(accessToken);
            String jsonBody = objectMapper.writeValueAsString(body);
            HttpEntity<String> request = new HttpEntity<>(jsonBody, headers);
            restTemplate.exchange(url, HttpMethod.POST, request, String.class);
        } catch (Exception e) {
            log.error("Error posting to Bitbucket API {}: {}", url, e.getMessage(), e);
            throw new RuntimeException("Bitbucket API POST failed", e);
        }
    }

    public ResponseEntity<String> exchange(URI uri, HttpMethod method, HttpEntity<?> request) {
        return restTemplate.exchange(uri, method, request, String.class);
    }

    public <T> ResponseEntity<T> exchange(URI uri, HttpMethod method, HttpEntity<?> request, Class<T> responseType) {
        return restTemplate.exchange(uri, method, request, responseType);
    }

    public JsonNode parseJson(String json) {
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            log.error("Error parsing JSON: {}", e.getMessage(), e);
            throw new RuntimeException("JSON parsing failed", e);
        }
    }

    public String getApiUrl() {
        return properties.getApiUrl();
    }
}
