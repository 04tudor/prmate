package com.review.reviewservice.controller;

import com.review.reviewservice.service.TermsAndConditionsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
@RequestMapping("/terms")
@RequiredArgsConstructor
public class TermsAndConditionsController {

    private final TermsAndConditionsService termsService;

    @GetMapping(value="/user", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> getUserTerms() throws IOException {
        String html = termsService.loadMarkdownAsHtml("terms.md");
        return ResponseEntity.ok()
                .header("Content-Type", "text/html")
                .header("Cache-Control", "no-cache, no-store, must-revalidate")
                .body(html);
    }

    @GetMapping(value="/privacy", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> getPrivacyPolicy() throws IOException {
        String html = termsService.loadMarkdownAsHtml("privacy-policy.md");
        return ResponseEntity.ok()
                .header("Content-Type", "text/html")
                .header("Cache-Control", "no-cache, no-store, must-revalidate")
                .body(html);
    }

}