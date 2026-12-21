package com.review.reviewservice.service.scm;

import com.review.reviewservice.dto.ProjectAuditData;
import com.review.reviewservice.dto.RepositoryPermissionDto;
import com.review.reviewservice.dto.bitbucket.FileData;
import com.review.reviewservice.service.bitbucket.BitbucketService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class BitbucketSourceControlService implements SourceControlService {

    private final BitbucketService bitbucketService;

    @Override
    public List<RepositoryPermissionDto> getUserRepositoryPermissions(String username) {
        return bitbucketService.getUserRepositoryPermissions(username);
    }

    @Override
    public List<String> getRepositoryBranches(String repoFullName, String username) {
        return bitbucketService.getRepositoryBranches(repoFullName, username);
    }

    @Override
    public List<FileData> getAllRepositoryFiles(String repoFullName, String branch, String username) {
        return bitbucketService.getAllRepositoryFiles(repoFullName, branch, username);
    }

    @Override
    public List<FileData> getAllRepositoryFilesForProjectAnalysis(String repoFullName, String branch, String username) {
        return bitbucketService.getAllRepositoryFilesForProjectAnalysis(repoFullName, branch, username);
    }

    @Override
    public ProjectAuditData collectProjectAuditData(String repoFullName, String branch, String username) {
        return bitbucketService.collectProjectAuditData(repoFullName, branch, username);
    }
}

