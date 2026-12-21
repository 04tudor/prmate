package com.review.reviewservice.service;

import com.vladsch.flexmark.html.HtmlRenderer;
import com.vladsch.flexmark.parser.Parser;
import com.vladsch.flexmark.util.data.MutableDataSet;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
@Service
public class TermsAndConditionsService {

    private final Parser parser;
    private final HtmlRenderer renderer;

    public TermsAndConditionsService(){
        MutableDataSet options = new MutableDataSet();
        parser = Parser.builder(options).build();
        renderer = HtmlRenderer.builder(options).build();
    }

    public String loadMarkdownAsHtml(String fileName) throws IOException {
        ClassPathResource resource = new ClassPathResource("markdown/" + fileName);
        String markdown = new String(resource.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        return renderer.render(parser.parse(markdown));
    }
}
