# Bitbucket repository sync API migration

## Context

The Bitbucket repository sync currently calls `GET /2.0/workspaces`, which is not a valid collection endpoint. The current Bitbucket Cloud API exposes the authenticated user's workspaces through `GET /2.0/user/workspaces`. Its response nests each slug under `values[].workspace.slug`.

The application persists each repository's effective permission through `RepositoryPermissionDto` and `RepositorySyncService`, so listing repositories with `role=member` and hard-coding the permission as `member` does not preserve the existing functional contract.

## Design

`BitbucketRepositoryService.getUserRepositoryPermissions` will:

1. Fetch all pages from `GET /2.0/user/workspaces?pagelen=100`.
2. Extract and de-duplicate non-blank `values[].workspace.slug` values.
3. For each workspace, fetch all pages from `GET /2.0/user/workspaces/{workspace}/permissions/repositories?pagelen=100`.
4. Map `values[].repository.full_name`, `uuid`, and `name`, plus `values[].permission`, to `RepositoryPermissionDto`.
5. De-duplicate repositories by UUID while preserving stable response order.

The configured OAuth scopes `account` and `repository` already satisfy these endpoints, so OAuth configuration does not change.

## Failure safety

An authorization error, removed endpoint response, or malformed Bitbucket response must raise `BitbucketPermissionsUnavailableException`. The sync then exits before comparing remote and local repositories, preventing an incomplete remote result from deleting valid local records.

An authenticated user with a valid, empty workspace result remains a valid empty result. A response that lacks the expected paginated `values` array is treated as malformed rather than empty.

## Performance

The algorithm remains one workspace-list request plus one paginated permission request per workspace. Page size remains 100. Compared with the current implementation, request count and asymptotic complexity are unchanged. De-duplication uses insertion-ordered maps/sets and adds linear in-memory work only.

## Tests

Unit tests will cover:

- nested workspace slug extraction;
- mapping of `admin`, `write`, and `read` permissions;
- pagination at both levels;
- repository de-duplication;
- malformed responses and unavailable workspace permission pages failing safely.

## Scope

No database schema, controller contract, frontend behavior, OAuth scope, branch retrieval, or repository content API changes are included.
