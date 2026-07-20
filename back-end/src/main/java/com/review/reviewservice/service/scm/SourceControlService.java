package com.review.reviewservice.service.scm;

import com.review.reviewservice.dto.ProjectAuditData;
import com.review.reviewservice.dto.RepositoryPermissionDto;
import com.review.reviewservice.dto.bitbucket.FileData;

import java.util.List;

public interface SourceControlService {

    List<RepositoryPermissionDto> getUserRepositoryPermissions(String username);

    List<String> getRepositoryBranches(String repoFullName, String username);

    List<FileData> getAllRepositoryFiles(String repoFullName, String branch, String username);

    default List<FileData> getAllRepositoryFilesForProjectAnalysis(String repoFullName, String branch, String username) {
        return getAllRepositoryFiles(repoFullName, branch, username);
    }

    ProjectAuditData collectProjectAuditData(String repoFullName, String branch, String username);
}

