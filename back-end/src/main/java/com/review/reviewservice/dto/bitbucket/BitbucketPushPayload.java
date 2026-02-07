package com.review.reviewservice.dto.bitbucket;


import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import java.util.List;

@Data
public class BitbucketPushPayload {
    private Push push;
    private Actor actor;
    private Repository repository;

    @Data
    public static class Push {
        private List<Change> changes;
    }

    @Data
    public static class Change {
        @JsonProperty("new")
        private BranchInfo newBranch;

        @JsonProperty("old")
        private BranchInfo old;

        private boolean closed;
        private boolean created;
        private boolean forced;
        private boolean truncated;
    }

    @Data
    public static class BranchInfo {
        private String name;
        private String type;
        private Target target;
        private Links links;
    }

    @Data
    public static class Target {
        private String hash;
        private String type;
        private String date;
        private String message;
        private Author author;
        private List<Parent> parents;
        private Links links;
        private Summary summary;
    }

    @Data
    public static class Parent {
        private String hash;
        private String type;
        private Links links;
    }

    @Data
    public static class Author {
        private String raw;
        private String type;
        private User user;
    }

    @Data
    public static class User {
        private String type;
        private String uuid;

        @JsonProperty("display_name")
        private String displayName;

        private String nickname;

        @JsonProperty("account_id")
        private String accountId;

        private Links links;
    }

    @Data
    public static class Summary {
        private String raw;
        private String html;
        private String type;
        private String markup;
    }

    @Data
    public static class Actor {
        private String type;
        private String uuid;

        @JsonProperty("display_name")
        private String displayName;

        private String nickname;

        @JsonProperty("account_id")
        private String accountId;

        private Links links;
    }

    @Data
    public static class Repository {
        private String scm;
        private String name;
        private String type;
        private String uuid;

        @JsonProperty("full_name")
        private String fullName;

        @JsonProperty("is_private")
        private boolean isPrivate;

        private Owner owner;
        private Project project;
        private Workspace workspace;
        private Links links;
    }

    @Data
    public static class Owner {
        private String type;
        private String uuid;
        private String username;

        @JsonProperty("display_name")
        private String displayName;

        private Links links;
    }

    @Data
    public static class Project {
        private String key;
        private String name;
        private String type;
        private String uuid;
        private Links links;
    }

    @Data
    public static class Workspace {
        private String name;
        private String slug;
        private String type;
        private String uuid;
        private Links links;
    }

    @Data
    public static class Links {
        private Link html;
        private Link self;
        private Link avatar;
        private Link commits;

        @JsonProperty("pullrequest_create")
        private Link pullrequestCreate;
    }

    @Data
    public static class Link {
        private String href;
    }
}