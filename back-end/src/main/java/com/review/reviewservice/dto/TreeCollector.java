package com.review.reviewservice.dto;


import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

public  class TreeCollector {
    private final List<String> directories = new ArrayList<>();
    private final List<String> files = new ArrayList<>();
    private final Map<String, Long> fileSizes = new java.util.HashMap<>();

    public void addDirectory(String path) {
        directories.add(path);
    }

    public void addFile(String path, long size) {
        files.add(path);
        fileSizes.put(path, size);
    }

    public List<String> getAllPaths() {
        List<String> all = new ArrayList<>(directories);
        all.addAll(files);
        return all;
    }

    public int getTotalFiles() {
        return files.size();
    }

    public int getTotalDirectories() {
        return directories.size();
    }

    public long getEstimatedLoc() {
        return fileSizes.values().stream().mapToLong(s -> s / 40).sum();
    }

    public Map<String, Integer> getFilesByExtension() {
        Map<String, Integer> counts = new java.util.HashMap<>();
        for (String file : files) {
            String ext = file.contains(".") ? file.substring(file.lastIndexOf(".")) : "no-ext";
            counts.merge(ext, 1, Integer::sum);
        }
        return counts.entrySet().stream()
                .sorted((a, b) -> b.getValue().compareTo(a.getValue()))
                .limit(15)
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue,
                        (a, b) -> a, java.util.LinkedHashMap::new));
    }

    public Map<String, Integer> getFilesByTopDirectory() {
        Map<String, Integer> counts = new java.util.HashMap<>();
        for (String file : files) {
            String topDir = file.contains("/") ? file.split("/")[0] : "(root)";
            counts.merge(topDir, 1, Integer::sum);
        }
        return counts.entrySet().stream()
                .sorted((a, b) -> b.getValue().compareTo(a.getValue()))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue,
                        (a, b) -> a, java.util.LinkedHashMap::new));
    }

    public String buildTreeString() {
        StringBuilder sb = new StringBuilder();

        List<String> allPaths = new ArrayList<>();
        allPaths.addAll(directories.stream().map(d -> d + "/").toList());
        allPaths.addAll(files);
        allPaths.sort(String::compareTo);

        int maxEntries = 200;
        int shown = 0;

        for (String path : allPaths) {
            if (shown >= maxEntries) {
                sb.append("... and ").append(allPaths.size() - maxEntries).append(" more entries\n");
                break;
            }

            int depth = path.split("/").length - 1;
            String indent = "  ".repeat(Math.min(depth, 5));
            String name = path.contains("/") ? path.substring(path.lastIndexOf("/") + 1) : path;

            if (path.endsWith("/")) {
                sb.append(indent).append(" ").append(name).append("\n");
            } else {
                sb.append(indent).append(" ").append(name).append("\n");
            }
            shown++;
        }

        return sb.toString();
    }
}
