package com.review.reviewservice.service.scm;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SourceControlServiceRouter {

    public static final String BITBUCKET = "bitbucket-login";
    public static final String GITHUB = "github-login";

    private final BitbucketSourceControlService bitbucketService;
    private final GithubSourceControlService githubService;

    public SourceControlService resolve(String registrationId) {
        if (GITHUB.equals(registrationId)) {
            return githubService;
        }
        return bitbucketService;
    }
}

