package com.review.reviewservice.service.bitbucket;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.exceptions.OAuth2TokenNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.stereotype.Service;
@Service
@RequiredArgsConstructor
public class BitbucketOAuthService {


    private final OAuth2AuthorizedClientService authorizedClientService;

    public String getAccessToken(String username) {

        OAuth2AuthorizedClient client =
                authorizedClientService.loadAuthorizedClient(
                        StringConstants.REGISTRATION_ID,
                        username
                );

        if (client == null || client.getAccessToken() == null) {
            throw new OAuth2TokenNotFoundException(
                    "No Bitbucket token found for user " + username
            );
        }

        return client.getAccessToken().getTokenValue();
    }
}