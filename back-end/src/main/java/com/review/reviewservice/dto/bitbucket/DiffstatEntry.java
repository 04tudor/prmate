package com.review.reviewservice.dto.bitbucket;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
public class DiffstatEntry {

    @JsonProperty("lines_added")
    private int linesAdded;

    @JsonProperty("lines_removed")
    private int linesRemoved;

    private String status;

    @JsonProperty("new")
    private FileInfo newFile;

    private FileInfo old;
}
