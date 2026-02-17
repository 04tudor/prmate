package com.review.reviewservice.dto.bitbucket;

import lombok.Data;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

@Data
public class FileData {
    private String path;
    private String content;

    /**
     * Maps file line numbers to themselves for lines that appear in the diff.
     * Only lines present in this map can receive inline comments in Bitbucket.
     * Key = file line number, Value = same line number (for commentable lines)
     */
    private Map<Integer, Integer> fileLineToDiffLine;

    public FileData(String path, String content) {
        this.path = path;
        this.content = content;
        this.fileLineToDiffLine = new HashMap<>();
    }

    public FileData(String path, String content, Map<Integer, Integer> fileLineToDiffLine) {
        this.path = path;
        this.content = content;
        this.fileLineToDiffLine = fileLineToDiffLine != null ? fileLineToDiffLine : new HashMap<>();
    }


    public int convertToDiffLine(int fileLine) {
        if (fileLineToDiffLine == null || fileLineToDiffLine.isEmpty()) {
            return fileLine;
        }
        return fileLineToDiffLine.getOrDefault(fileLine, fileLine);
    }

    public boolean isLineCommentable(int fileLine) {
        if (fileLineToDiffLine == null || fileLineToDiffLine.isEmpty()) {
            return true;
        }
        return fileLineToDiffLine.containsKey(fileLine);
    }


    public int findNearestCommentableLine(int fileLine, int maxDistance) {
        if (isLineCommentable(fileLine)) {
            return fileLine;
        }

        if (fileLineToDiffLine == null || fileLineToDiffLine.isEmpty()) {
            return fileLine;
        }

        Set<Integer> commentableLines = fileLineToDiffLine.keySet();

        for (int distance = 1; distance <= maxDistance; distance++) {
            int forward = fileLine + distance;
            int backward = fileLine - distance;

            if (commentableLines.contains(forward)) {
                return forward;
            }
            if (backward >= 1 && commentableLines.contains(backward)) {
                return backward;
            }
        }

        return -1;
    }


    public Set<Integer> getCommentableLines() {
        if (fileLineToDiffLine == null) {
            return Set.of();
        }
        return fileLineToDiffLine.keySet();
    }

    public boolean hasDiffMapping() {
        return fileLineToDiffLine != null && !fileLineToDiffLine.isEmpty();
    }
}