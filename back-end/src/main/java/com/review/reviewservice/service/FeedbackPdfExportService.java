package com.review.reviewservice.service;

import com.review.reviewservice.dto.FeedbackType;
import com.review.reviewservice.exceptions.ForbiddenException;
import com.review.reviewservice.exceptions.ResourceNotFoundException;
import com.review.reviewservice.model.entity.Feedback;
import com.review.reviewservice.model.repository.FeedbackRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.commonmark.ext.gfm.tables.*;
import org.commonmark.node.*;
import org.commonmark.parser.Parser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.imageio.ImageIO;
import java.io.*;
import java.awt.image.BufferedImage;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;


@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FeedbackPdfExportService {

    private static final float FONT_SIZE = 9.8f;
    private static final float H1_SIZE   = 18f;
    private static final float H2_SIZE   = 14f;
    private static final float H3_SIZE   = 11.5f;
    private static final float CODE_SIZE = 9f;
    private static final float META_SIZE = 9f;
    private static final float TABLE_FONT_SIZE = 8.6f;
    private static final float LEADING   = 14.5f;
    private static final float MARGIN    = 42f;
    private static final float TABLE_CELL_PAD_X = 4f;
    private static final float TABLE_CELL_PAD_Y = 4f;
    private static final float TABLE_LINE_HEIGHT = 10.8f;
    private static final float TABLE_ROW_EXTRA_PAD = 4.0f;
    private static final float HEADER_LOGO_W = 70f;
    private static final float HEADER_LOGO_H = 70f;
    private static final float HEADER_BLOCK_H = 138f;
    private static final float TABLE_HEADER_H = 24f;
    private static final float TABLE_ROW_GAP = 5.6f;
    private static final float TABLE_POST_GAP = 12f;

    private static final float[] C_H1           = {0.08f, 0.08f, 0.08f};
    private static final float[] C_H2           = {0.15f, 0.15f, 0.15f};
    private static final float[] C_H3           = {0.22f, 0.22f, 0.22f};
    private static final float[] C_BODY         = {0.15f, 0.15f, 0.15f};
    private static final float[] C_META         = {0.40f, 0.40f, 0.40f};
    private static final float[] C_CODE_BG      = {0.94f, 0.94f, 0.96f};
    private static final float[] C_CODE_TEXT    = {0.18f, 0.18f, 0.18f};
    private static final float[] C_RULE         = {0.78f, 0.78f, 0.78f};
    private static final float[] C_ACCENT       = {0.22f, 0.38f, 0.82f};
    private static final float[] C_TH_BG        = {0.86f, 0.89f, 0.96f};
    private static final float[] C_TR_ALT       = {0.97f, 0.97f, 0.98f};
    private static final float[] C_TABLE_BORDER = {0.72f, 0.72f, 0.78f};

    private static final String FONT_REGULAR = "/fonts/DejaVuSans.ttf";
    private static final String FONT_BOLD    = "/fonts/DejaVuSans-Bold.ttf";

    private static final DateTimeFormatter DATE_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private final FeedbackRepository feedbackRepository;


    public FeedbackPdfExportResult exportFeedbackPdf(Long feedbackId, String currentUsername) {
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new ResourceNotFoundException("Feedback not found: " + feedbackId));

        if (!currentUsername.equals(feedback.getReviewedByUsername()))
            throw new ForbiddenException("You are not authorized to export this feedback");

        try (PDDocument document = new PDDocument()) {
            PDFont regular = loadFont(document, FONT_REGULAR);
            PDFont bold    = loadFont(document, FONT_BOLD);
            PDImageXObject logo = loadLogo(document);

            PageWriter w = new PageWriter(document, regular, bold);
            writeHeader(w, feedback, logo);
            renderMarkdown(feedback.getComment(), w);
            w.finish();

            return new FeedbackPdfExportResult(
                    toBytes(document),
                    feedback.getFeedbackType(),
                    feedback.getPrId(),
                    feedback.getCommitHash(),
                    resolveRepoFullName(feedback)
            );
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to generate feedback PDF", e);
        }
    }

    public record FeedbackPdfExportResult(
            byte[] pdfBytes, FeedbackType feedbackType,
            Long prId, String commitHash, String repoFullName) {}


    private void writeHeader(PageWriter w, Feedback feedback, PDImageXObject logo) throws IOException {
        float headerTop = w.getY();
        float headerBottom = headerTop - HEADER_BLOCK_H;

        w.drawFilledRect(MARGIN, headerBottom, w.getContentWidth(), HEADER_BLOCK_H, new float[] {0.98f, 0.99f, 1.0f});
        drawLogo(w, logo, MARGIN + 4, headerTop - HEADER_LOGO_H - 10f);

        float rightX = MARGIN + HEADER_LOGO_W + 20f;
        float rightW = w.getContentWidth() - HEADER_LOGO_W - 20f;
        float titleY = headerTop - 14f;
        float descY = titleY - 16f;
        float cardGap = 8f;
        float cardW = (rightW - cardGap) / 2f;
        float cardH = 21f;

        w.drawTextAt(rightX, titleY, "Feedback Export", w.boldFont(), 15.5f, C_H1);

        float metaStartY = headerTop - 52f;
        drawMetaCard(w, rightX, metaStartY, cardW, cardH, "Repository", safe(resolveRepoFullName(feedback)), true);
        drawMetaCard(w, rightX + cardW + cardGap, metaStartY, cardW, cardH, "Type",
                safe(feedback.getFeedbackType() != null ? feedback.getFeedbackType().name() : null), true);

        drawMetaCard(w, rightX, metaStartY - 25f, cardW, cardH, "Author", safe(feedback.getPrAuthorUsername()), false);
        drawMetaCard(w, rightX + cardW + cardGap, metaStartY - 25f, cardW, cardH, "Date",
                feedback.getCreatedAt() != null ? DATE_FMT.format(feedback.getCreatedAt()) : "-", false);

        drawMetaCard(w, rightX, metaStartY - 50f, cardW, cardH, "Model", safe(feedback.getModel()), false);
        drawMetaCard(w, rightX + cardW + cardGap, metaStartY - 50f, cardW, cardH, "Scope", feedbackScope(feedback), false);

        w.skipPx(HEADER_BLOCK_H - 6f);
    }

    private void drawLogo(PageWriter w, PDImageXObject logo, float x, float y) throws IOException {
        if (logo == null) {
            return;
        }
        w.drawImage(logo, x, y, HEADER_LOGO_W, HEADER_LOGO_H);
    }

    private void drawMetaCard(PageWriter w, float x, float y, float width, float height, String label, String value, boolean primary) throws IOException {
        float[] border = primary ? C_ACCENT : C_TABLE_BORDER;
        w.drawFrameRect(x, y, width, height, border);
        w.drawTextAt(x + 7f, y + height - 9f, label.toUpperCase(), w.boldFont(), 6.8f, C_META);
        w.drawTextAt(x + 7f, y + 5f, norm(value), w.regularFont(), primary ? 8.6f : 8.2f, C_BODY);
    }

    private String exportSummaryLine(Feedback feedback) {
        List<String> parts = new ArrayList<>();
        parts.add(safe(resolveRepoFullName(feedback)));
        parts.add(safe(feedback.getFeedbackType() != null ? feedback.getFeedbackType().name() : null));
        if (feedback.getBranch() != null && !feedback.getBranch().isBlank()) {
            parts.add("branch " + feedback.getBranch());
        }
        if (feedback.getPrId() != null) {
            parts.add("PR #" + feedback.getPrId());
        }
        if (feedback.getCommitHash() != null && !feedback.getCommitHash().isBlank()) {
            parts.add("commit " + shortHash(feedback.getCommitHash()));
        }
        return String.join("  |  ", parts);
    }

    private String feedbackScope(Feedback feedback) {
        if (feedback.getFeedbackType() == FeedbackType.PR_REVIEW && feedback.getPrId() != null) {
            return "PR #" + feedback.getPrId();
        }
        if (feedback.getFeedbackType() == FeedbackType.PUSH_REVIEW && feedback.getCommitHash() != null) {
            return shortHash(feedback.getCommitHash());
        }
        if (feedback.getBranch() != null && !feedback.getBranch().isBlank()) {
            return feedback.getBranch();
        }
        return "-";
    }

    private String shortHash(String value) {
        if (value == null || value.isBlank()) {
            return "-";
        }
        return value.length() <= 12 ? value : value.substring(0, 12);
    }

    private void renderMarkdown(String md, PageWriter w) throws IOException {
        if (md == null || md.isBlank()) return;
        Parser parser = Parser.builder()
                .extensions(List.of(TablesExtension.create()))
                .build();
        renderNode(parser.parse(md), w, 0);
    }

    private void renderNode(Node node, PageWriter w, int depth) throws IOException {
        for (Node child = node.getFirstChild(); child != null; child = child.getNext()) {

            if (child instanceof Heading h) {
                w.skipPx(h.getLevel() == 1 ? 12 : 8);
                float   sz  = switch (h.getLevel()) { case 1 -> H1_SIZE; case 2 -> H2_SIZE; default -> H3_SIZE; };
                float[] col = switch (h.getLevel()) { case 1 -> C_H1; case 2 -> C_H2; default -> C_H3; };
                w.setColor(col);
                w.writeBoldLine(norm(extractText(child)), sz);
                if (h.getLevel() <= 2) { w.skipPx(2); w.drawHRule(h.getLevel() == 1 ? C_H2 : C_RULE); }
                w.setColor(C_BODY);
                w.skipPx(5);

            } else if (child instanceof TableBlock tb) {
                w.skipPx(6);
                renderTable(tb, w);
                w.skipPx(TABLE_POST_GAP);

            } else if (child instanceof Paragraph p) {
                w.writeWrappedSegs(extractSegs(p), FONT_SIZE);
                w.skipPx(6);

            } else if (child instanceof OrderedList ol) {
                int[] cnt = {ol.getStartNumber()};
                for (Node item = ol.getFirstChild(); item != null; item = item.getNext())
                    if (item instanceof ListItem) {
                        w.writeWrappedSegs(segsItem(item, "    ".repeat(depth) + cnt[0]++ + ".  "), FONT_SIZE);
                        w.skipPx(1);
                    }
                w.skipPx(4);

            } else if (child instanceof BulletList) {
                renderNode(child, w, depth + 1);
                if (depth == 0) w.skipPx(4);

            } else if (child instanceof ListItem) {
                String bullet = depth <= 1 ? "\u2022  " : "\u2013  ";
                w.writeWrappedSegs(segsItem(child, "    ".repeat(Math.max(0, depth - 1)) + bullet), FONT_SIZE);
                w.skipPx(1);

            } else if (child instanceof FencedCodeBlock cb)   { renderCode(cb.getLiteral(), w);
            } else if (child instanceof IndentedCodeBlock cb) { renderCode(cb.getLiteral(), w);

            } else if (child instanceof BlockQuote) {
                w.setColor(C_META);
                w.writeWrappedSegs(List.of(new Seg("  \u2502  " + norm(extractText(child).trim()), false)), FONT_SIZE);
                w.setColor(C_BODY);
                w.skipPx(5);

            } else if (child instanceof ThematicBreak) {
                w.skipPx(5); w.drawHRule(C_RULE); w.skipPx(5);
            } else {
                renderNode(child, w, depth);
            }
        }
    }


    private void renderTable(TableBlock tb, PageWriter w) throws IOException {
        List<String> headers = new ArrayList<>();
        List<List<String>> rows = new ArrayList<>();
        for (Node sec = tb.getFirstChild(); sec != null; sec = sec.getNext()) {
            if (sec instanceof TableHead) {
                Node row = sec.getFirstChild();
                if (row != null)
                    for (Node cell = row.getFirstChild(); cell != null; cell = cell.getNext())
                        headers.add(norm(extractText(cell)).trim());
            } else if (sec instanceof TableBody) {
                for (Node row = sec.getFirstChild(); row != null; row = row.getNext()) {
                    List<String> cells = new ArrayList<>();
                    for (Node cell = row.getFirstChild(); cell != null; cell = cell.getNext())
                        cells.add(norm(extractText(cell)).trim());
                    rows.add(cells);
                }
            }
        }
        int cols = headers.isEmpty() ? (rows.isEmpty() ? 0 : rows.get(0).size()) : headers.size();
        if (cols == 0) return;
        float[] cw = colWidths(headers, rows, cols, w.getContentWidth());
        float firstRowH = rows.isEmpty() ? TABLE_HEADER_H : estimateRowHeight(rows.get(0), cw);
        if (w.getY() - (TABLE_HEADER_H + firstRowH) < MARGIN + 20) w.forceNewPage();
        w.drawTable(headers, rows, cols, cw, firstRowH);
    }

    private float[] colWidths(List<String> hdr, List<List<String>> rows, int cols, float total) {
        float[] weights = defaultColumnWeights(cols);
        if (cols == 5) {
            weights = new float[] {0.09f, 0.22f, 0.25f, 0.24f, 0.20f};
        }

        float[] widths = new float[cols];
        float remaining = total;
        float weightSum = 0f;

        for (int c = 0; c < cols; c++) {
            weightSum += weights[c];
        }

        for (int c = 0; c < cols; c++) {
            widths[c] = total * (weights[c] / weightSum);
        }

        float[] minWidths = minColumnWidths(hdr, cols, total);
        float allocated = 0f;
        for (int c = 0; c < cols; c++) {
            widths[c] = Math.max(widths[c], minWidths[c]);
            allocated += widths[c];
        }

        if (allocated > total) {
            float scale = total / allocated;
            for (int c = 0; c < cols; c++) {
                widths[c] *= scale;
            }
        }

        normalizeWidths(widths, total);
        return widths;
    }

    private float estimateTableRowHeight(List<List<String>> rows, float[] cw) {
        float maxRowH = TABLE_HEADER_H;
        for (List<String> row : rows) {
            maxRowH = Math.max(maxRowH, estimateRowHeight(row, cw));
        }
        return maxRowH;
    }

    private float estimateRowHeight(List<String> row, float[] cw) {
        float rowH = TABLE_HEADER_H;
        for (int c = 0; c < cw.length; c++) {
            String cell = c < row.size() ? row.get(c) : "";
            int lines = estimateWrappedLineCount(cell, Math.max(10f, cw[c] - TABLE_CELL_PAD_X * 2));
            float cellH = Math.max(TABLE_HEADER_H, lines * TABLE_LINE_HEIGHT + TABLE_CELL_PAD_Y * 2 + TABLE_ROW_EXTRA_PAD);
            rowH = Math.max(rowH, cellH);
        }
        return rowH;
    }

    private int estimateWrappedLineCount(String text, float maxWidth) {
        String value = text == null ? "" : text.strip();
        if (value.isEmpty()) {
            return 1;
        }

        String[] words = value.split("\\s+");
        float used = 0f;
        int lines = 1;

        for (String word : words) {
            float wordWidth = approximateTextWidth(word);
            float spaceWidth = approximateTextWidth(" ");
            float needed = wordWidth + (used > 0 ? spaceWidth : 0f);

            if (used > 0 && used + needed > maxWidth) {
                lines++;
                used = wordWidth;
            } else if (wordWidth > maxWidth) {
                int chunks = Math.max(1, (int) Math.ceil(wordWidth / maxWidth));
                lines += chunks - 1;
                used = wordWidth / chunks;
            } else {
                used += needed;
            }
        }

        return Math.max(lines, 1);
    }

    private float approximateTextWidth(String text) {
        if (text == null || text.isBlank()) {
            return 0f;
        }
        return text.length() * TABLE_FONT_SIZE * 0.45f;
    }

    private float[] defaultColumnWeights(int cols) {
        float[] weights = new float[cols];
        if (cols <= 0) {
            return weights;
        }

        float even = 1f / cols;
        for (int i = 0; i < cols; i++) {
            weights[i] = even;
        }
        return weights;
    }

    private float[] minColumnWidths(List<String> headers, int cols, float total) {
        float[] min = new float[cols];
        for (int c = 0; c < cols; c++) {
            String header = c < headers.size() ? headers.get(c) : "";
            float base = switch (c) {
                case 0 -> total * 0.11f;
                case 1 -> total * 0.18f;
                case 2 -> total * 0.28f;
                case 3 -> total * 0.18f;
                case 4 -> total * 0.18f;
                default -> total * 0.10f;
            };
            float headerWidth = header == null ? 0f : header.length() * 5.0f;
            min[c] = Math.max(base, headerWidth + 12f);
        }
        return min;
    }

    private void normalizeWidths(float[] widths, float total) {
        float sum = 0f;
        for (float width : widths) {
            sum += width;
        }
        if (sum <= 0f) {
            float even = total / Math.max(1, widths.length);
            for (int i = 0; i < widths.length; i++) {
                widths[i] = even;
            }
            return;
        }
        for (int i = 0; i < widths.length; i++) {
            widths[i] = widths[i] / sum * total;
        }
    }

    private void renderCode(String literal, PageWriter w) throws IOException {
        if (literal == null || literal.isBlank()) return;
        String[] lines = literal.replace("\r", "").split("\n", -1);
        int last = lines.length - 1;
        while (last > 0 && lines[last].isBlank()) last--;
        float blockH = (last + 1) * LEADING + 10;
        if (w.getY() - blockH < MARGIN) w.forceNewPage();
        w.skipPx(4);
        w.drawFilledRect(MARGIN - 2, w.getY() - blockH + LEADING - 2, w.getContentWidth() + 4, blockH, C_CODE_BG);
        w.setColor(C_CODE_TEXT);
        for (int i = 0; i <= last; i++) w.writeRegularLine("  " + norm(lines[i]), CODE_SIZE);
        w.setColor(C_BODY);
        w.skipPx(TABLE_POST_GAP);
    }

    record Seg(String text, boolean bold) {}

    private List<Seg> extractSegs(Node parent) {
        List<Seg> out = new ArrayList<>();
        collectSegs(parent, out, false);
        return out;
    }

    private List<Seg> segsItem(Node item, String prefix) {
        List<Seg> out = new ArrayList<>();
        out.add(new Seg(prefix, false));
        for (Node child = item.getFirstChild(); child != null; child = child.getNext()) {
            if (child instanceof Paragraph) collectSegs(child, out, false);
            else if (child instanceof Text t) out.add(new Seg(norm(t.getLiteral()), false));
        }
        return out;
    }

    private void collectSegs(Node node, List<Seg> out, boolean bold) {
        for (Node child = node.getFirstChild(); child != null; child = child.getNext()) {
            if      (child instanceof Text t)         out.add(new Seg(norm(t.getLiteral()), bold));
            else if (child instanceof StrongEmphasis) collectSegs(child, out, true);
            else if (child instanceof Emphasis)       collectSegs(child, out, bold);
            else if (child instanceof Code c)         out.add(new Seg(norm(c.getLiteral()), false));
            else if (child instanceof SoftLineBreak
                    || child instanceof HardLineBreak)  out.add(new Seg(" ", false));
            else                                      collectSegs(child, out, bold);
        }
    }

    private String extractText(Node node) {
        StringBuilder sb = new StringBuilder();
        collectText(node, sb);
        return sb.toString();
    }

    private void collectText(Node node, StringBuilder sb) {
        for (Node child = node.getFirstChild(); child != null; child = child.getNext()) {
            if      (child instanceof Text t)                              sb.append(t.getLiteral());
            else if (child instanceof Code c)                              sb.append(c.getLiteral());
            else if (child instanceof SoftLineBreak
                    || child instanceof HardLineBreak)                      sb.append(" ");
            else                                                           collectText(child, sb);
        }
    }

    private String norm(String input) {
        if (input == null) return "";
        return sanitize(mapEmoji(input));
    }

    /**
     * Map supplementary-plane emoji (U+1F000+) — not in DejaVu —
     * to BMP Unicode symbols that DejaVu DOES support.
     *
     * BMP symbols kept as-is (DejaVu has them):
     *   U+2190–U+21FF  Arrows:  → ← ↑ ↓ ⇒
     *   U+2600–U+26FF  Misc:    ⚠ ⚡ ☑ ☎ ♦ ♣
     *   U+2700–U+27BF  Dingbats: ✓ ✗ ✘ ✔ ✦ ✧ ❶
     *   U+25A0–U+25FF  Shapes:  ■ □ ● ○ ◆ ◇ ▲ ▶ ▷
     *   U+2022         Bullet:  •
     */
    private String mapEmoji(String s) {
        if (s == null) return "";
        return s
                // Status
                .replace("✅",  "\u2713")   // ✓ CHECK MARK
                .replace("☑️",  "\u2713")   // ✓
                .replace("☑",   "\u2713")   // ✓
                .replace("❌",  "\u2717")   // ✗ BALLOT X
                .replace("✗",   "\u2717")   // ✗
                .replace("✘",   "\u2718")   // ✘ HEAVY BALLOT X
                .replace("⚠️",  "\u26A0 ")  // ⚠ WARNING SIGN
                .replace("⛔",  "\u2717 ")  // ✗
                .replace("🚨",  "\u26A0 ")  // ⚠
                // Priority circles
                .replace("🔴",  "\u25CF ")  // ● BLACK CIRCLE
                .replace("🟠",  "\u25D6 ")  // ◖
                .replace("🟡",  "\u25CB ")  // ○ WHITE CIRCLE
                .replace("🟢",  "\u25C9 ")  // ◉ FISHEYE
                .replace("🔵",  "\u25CC ")  // ◌ DOTTED CIRCLE
                // Common icons
                .replace("💡",  "\u2605 ")  // ★ STAR
                .replace("🔒",  "\u25A0 ")  // ■
                .replace("🔑",  "\u2666 ")  // ♦
                .replace("📦",  "\u25A1 ")  // □
                .replace("📁",  "\u25B7 ")  // ▷
                .replace("🗂",   "\u25B7 ")  // ▷
                .replace("🛠",   "\u2692 ")  // ⚒ HAMMER AND PICK
                .replace("🧪",  "\u25C6 ")  // ◆
                .replace("🚀",  "\u25B6 ")  // ▶
                .replace("📊",  "\u25A3 ")  // ▣
                .replace("📝",  "\u270E ")  // ✎
                .replace("🔍",  "\u2315 ")  // ⌕
                .replace("✨",  "\u2605 ")  // ★
                .replace("⭐",  "\u2605 ")  // ★
                .replace("💪",  "\u25B6 ")  // ▶
                .replace("👍",  "\u2713 ")  // ✓
                .replace("👎",  "\u2717 ")  // ✗
                .replace("⚡",  "\u26A1 ")  // ⚡ HIGH VOLTAGE (DejaVu has it)
                .replace("🔥",  "\u25B2 ")  // ▲
                .replace("💥",  "\u2757 ")  // ❗
                .replace("📌",  "\u25CF ")  // ●
                .replace("🎯",  "\u25CE ")  // ◎
                .replace("🏆",  "\u2605 ")  // ★
                // Smart punctuation (keep — DejaVu has these)
                .replace("\u201C", "\"").replace("\u201D", "\"")
                .replace("\u2018", "'") .replace("\u2019", "'")
                .replace("\u00AB", "\"").replace("\u00BB", "\"")
                // Variation selectors — invisible, always remove
                .replace("\uFE0F", "")
                .replace("\uFE0E", "");
    }


    private String sanitize(String input) {
        if (input == null) return "";
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); ) {
            int cp = input.codePointAt(i);
            if (cp != 0x00
                    && (cp >= 0x20 || cp == 0x09 || cp == 0x0A)
                    && cp < 0x10000
                    && (cp < 0xE000 || cp > 0xF8FF)
                    && (cp < 0xFE00 || cp > 0xFE0F)
                    && (cp < 0xFFF0 || cp > 0xFFFF)) {
                sb.appendCodePoint(cp);
            }
            i += Character.charCount(cp);
        }
        return sb.toString();
    }

    private class PageWriter {
        private final PDDocument doc;
        private final PDFont     regular;
        private final PDFont     bold;
        private PDPageContentStream cs;
        private float y, pageW, pageH;
        private float cr = 0.15f, cg = 0.15f, cb = 0.15f;
        private boolean textMode = true;

        PageWriter(PDDocument doc, PDFont regular, PDFont bold) throws IOException {
            this.doc = doc; this.regular = regular; this.bold = bold;
            newPage();
        }

        float getY()            { return y; }
        float getContentWidth() { return pageW - 2 * MARGIN; }
        PDFont regularFont()    { return regular; }
        PDFont boldFont()       { return bold; }

        private void startTextMode() throws IOException {
            if (!textMode) {
                cs.beginText();
                cs.newLineAtOffset(MARGIN, y);
                textMode = true;
            }
        }

        private void endTextMode() throws IOException {
            if (textMode) {
                cs.endText();
                textMode = false;
            }
        }

        void setColor(float[] rgb) throws IOException { setColor(rgb[0], rgb[1], rgb[2]); }
        void setColor(float r, float g, float b) throws IOException {
            cr = r; cg = g; cb = b;
            endTextMode();
            cs.setNonStrokingColor(r, g, b);
            startTextMode();
        }

        void writeBoldLine(String text, float size) throws IOException {
            checkBreak(size + 4);
            startTextMode();
            cs.setFont(bold, size);
            cs.showText(text == null ? "" : text);
            cs.newLine(); y -= LEADING;
        }

        void writeRegularLine(String text, float size) throws IOException {
            checkBreak(size + 4);
            startTextMode();
            cs.setFont(regular, size);
            cs.showText(text == null ? "" : text);
            cs.newLine(); y -= LEADING;
        }

        void writeWrappedSegs(List<Seg> segs, float size) throws IOException {
            for (List<Seg> line : wrapSegs(segs, size)) {
                checkBreak(size + 4);
                startTextMode();
                for (Seg seg : line) {
                    cs.setFont(seg.bold() ? bold : regular, size);
                    if (!seg.text().isEmpty()) cs.showText(seg.text());
                }
                cs.newLine(); y -= LEADING;
            }
        }

        void skipPx(float px) throws IOException {
            if (y - px < MARGIN) { newPage(); return; }
            endTextMode();
            y -= px;
        }

        void drawHRule(float[] color) throws IOException {
            endTextMode();
            cs.setStrokingColor(color[0], color[1], color[2]);
            cs.setLineWidth(0.4f);
            cs.moveTo(MARGIN, y); cs.lineTo(pageW - MARGIN, y); cs.stroke();
            y -= 2;
        }

        void drawFilledRect(float x, float ry, float rw, float rh, float[] color) throws IOException {
            endTextMode();
            cs.setNonStrokingColor(color[0], color[1], color[2]);
            cs.addRect(x, ry, rw, rh); cs.fill();
            cs.setNonStrokingColor(cr, cg, cb);
        }

        void drawFrameRect(float x, float ry, float rw, float rh, float[] color) throws IOException {
            endTextMode();
            cs.setStrokingColor(color[0], color[1], color[2]);
            cs.setLineWidth(0.6f);
            cs.addRect(x, ry, rw, rh);
            cs.stroke();
            cs.setStrokingColor(cr, cg, cb);
        }

        void drawImage(PDImageXObject image, float x, float y, float width, float height) throws IOException {
            endTextMode();
            cs.drawImage(image, x, y, width, height);
        }

        void drawTextAt(float x, float ty, String text, PDFont font, float size, float[] color) throws IOException {
            endTextMode();
            cs.setNonStrokingColor(color[0], color[1], color[2]);
            cs.beginText();
            cs.setFont(font, size);
            cs.newLineAtOffset(x, ty);
            cs.showText(text == null ? "" : norm(text));
            cs.endText();
            cs.setNonStrokingColor(cr, cg, cb);
        }

        void forceNewPage() throws IOException { newPage(); }

        void drawTable(List<String> headers, List<List<String>> rows,
                       int cols, float[] cw, float rowH) throws IOException {
            endTextMode();
            float sx = MARGIN, sy = y, tw = sumW(cw, cols);

            drawTableHeader(headers, cols, cw, sx, sy, tw);

            float curY = sy - TABLE_HEADER_H;
            for (int r = 0; r < rows.size(); r++) {
                List<String> row = rows.get(r);
                List<List<String>> wrappedCells = new ArrayList<>();
                float maxRowH = 0f;

                for (int c = 0; c < cols; c++) {
                    String cell = c < row.size() ? row.get(c) : "";
                    List<String> wrapped = wrapCellText(cell, headerAt(headers, c), cw[c] - TABLE_CELL_PAD_X * 2, regular, TABLE_FONT_SIZE);
                    wrappedCells.add(wrapped);
                    float cellH = Math.max(TABLE_HEADER_H, wrapped.size() * (TABLE_FONT_SIZE + TABLE_ROW_GAP) + TABLE_CELL_PAD_Y * 2 + TABLE_ROW_EXTRA_PAD);
                    maxRowH = Math.max(maxRowH, cellH);
                }

                if (curY - maxRowH < MARGIN + 6) {
                    newPage();
                    sy = y;
                    curY = sy - TABLE_HEADER_H;
                    drawTableHeader(headers, cols, cw, sx, sy, tw);
                }

                if (r % 2 == 0) {
                    cs.setNonStrokingColor(C_TR_ALT[0], C_TR_ALT[1], C_TR_ALT[2]);
                    cs.addRect(sx, curY - maxRowH, tw, maxRowH); cs.fill();
                }

                float cx = sx;
                for (int c = 0; c < cols; c++) {
                    List<String> wrapped = wrappedCells.get(c);
                    drawWrappedCellText(
                            cx,
                            curY,
                            cw[c],
                            maxRowH,
                            wrapped,
                            regular,
                            TABLE_FONT_SIZE,
                            new float[] {0.10f, 0.10f, 0.10f}
                    );
                    cx += cw[c];
                }

                cs.setStrokingColor(C_TABLE_BORDER[0], C_TABLE_BORDER[1], C_TABLE_BORDER[2]);
                cs.setLineWidth(0.4f);
                float rowBottom = curY - maxRowH;
                cs.moveTo(sx, rowBottom);
                cs.lineTo(sx + tw, rowBottom);
                cs.stroke();

                float vx = sx;
                for (int c = 0; c <= cols; c++) {
                    cs.moveTo(vx, curY);
                    cs.lineTo(vx, rowBottom);
                    cs.stroke();
                    if (c < cols) vx += cw[c];
                }

                curY -= maxRowH;
            }

            y = curY;
            cs.setNonStrokingColor(cr, cg, cb);
        }

        private void drawTableHeader(List<String> headers, int cols, float[] cw, float sx, float sy, float tw) throws IOException {
            endTextMode();
            cs.setNonStrokingColor(C_TH_BG[0], C_TH_BG[1], C_TH_BG[2]);
            cs.addRect(sx, sy - TABLE_HEADER_H, tw, TABLE_HEADER_H); cs.fill();
            float cx = sx;
            for (int c = 0; c < cols; c++) {
                String header = c < headers.size() ? headers.get(c) : "";
                drawTextAt(cx + TABLE_CELL_PAD_X, sy - 15f, header, bold, TABLE_FONT_SIZE, new float[] {0.12f, 0.14f, 0.18f});
                cx += cw[c];
            }
        }

        private void drawWrappedCellText(
                float x,
                float rowTopY,
                float width,
                float height,
                List<String> lines,
                PDFont font,
                float size,
                float[] color) throws IOException {

            if (lines == null || lines.isEmpty()) {
                return;
            }

            float textX = x + TABLE_CELL_PAD_X;
            float textY = rowTopY - TABLE_CELL_PAD_Y - size - 1f;
            float clipX = x + 1f;
            float clipY = rowTopY - height + 1f;
            float clipW = Math.max(4f, width - 2f);
            float clipH = Math.max(4f, height - 2f);

            endTextMode();
            cs.saveGraphicsState();
            cs.addRect(clipX, clipY, clipW, clipH);
            cs.clip();
            cs.setNonStrokingColor(color[0], color[1], color[2]);

            for (String line : lines) {
                cs.beginText();
                cs.setFont(font, size);
                cs.newLineAtOffset(textX, textY);
                cs.showText(line == null ? "" : norm(line));
                cs.endText();
                textY -= (size + TABLE_ROW_GAP);
            }

            cs.restoreGraphicsState();
            cs.setNonStrokingColor(cr, cg, cb);
        }

        private float measureRowHeight(List<String> row, float[] cw, PDFont f, float size) throws IOException {
            float max = TABLE_HEADER_H;
            for (int c = 0; c < cw.length; c++) {
                String cell = c < row.size() ? row.get(c) : "";
                List<String> wrapped = wrapCellText(cell, "", cw[c] - TABLE_CELL_PAD_X * 2, f, size);
                max = Math.max(max, wrapped.size() * (size + TABLE_ROW_GAP) + TABLE_CELL_PAD_Y * 2);
            }
            return max;
        }

        private List<String> wrapCellText(String text, String header, float maxW, PDFont f, float size) throws IOException {
            List<String> lines = new ArrayList<>();
            String value = norm(text);
            if (value.isBlank()) {
                lines.add("");
                return lines;
            }

            if (isLocationColumn(header)) {
                return wrapLocationCellText(value, maxW, f, size);
            }

            String[] tokens = value.split("(?<=\\s)|(?=\\s)", -1);
            StringBuilder current = new StringBuilder();

            for (String token : tokens) {
                String candidate = current + token;
                if (current.length() > 0 && textWidth(candidate, f, size) > maxW) {
                    lines.add(current.toString().trim());
                    current = new StringBuilder(token.trim());
                    continue;
                }

                if (textWidth(token, f, size) > maxW && !token.isBlank()) {
                    for (String chunk : splitLongToken(token, f, size, maxW)) {
                        if (!current.isEmpty()) {
                            lines.add(current.toString().trim());
                            current = new StringBuilder();
                        }
                        lines.add(chunk);
                    }
                    continue;
                }

                current.append(token);
            }

            if (!current.isEmpty()) {
                lines.add(current.toString().trim());
            }
            if (lines.isEmpty()) {
                lines.add("");
            }
            return ensureLinesFit(lines, f, size, maxW);
        }

        private List<String> wrapLocationCellText(String text, float maxW, PDFont f, float size) throws IOException {
            List<String> lines = new ArrayList<>();
            String[] references = text.split("\\s*,\\s*");
            StringBuilder current = new StringBuilder();

            for (String reference : references) {
                if (reference == null || reference.isBlank()) {
                    continue;
                }

                String candidate = current.isEmpty() ? reference : current + ", " + reference;
                if (textWidth(candidate, f, size) <= maxW) {
                    current.setLength(0);
                    current.append(candidate);
                    continue;
                }

                if (!current.isEmpty()) {
                    lines.add(current.toString());
                    current.setLength(0);
                }

                if (textWidth(reference, f, size) <= maxW) {
                    current.append(reference);
                } else {
                    lines.addAll(splitLocationReference(reference, f, size, maxW));
                }
            }

            if (!current.isEmpty()) {
                lines.add(current.toString());
            }
            if (lines.isEmpty()) {
                lines.add(text);
            }
            return ensureLinesFit(lines, f, size, maxW);
        }

        private List<String> splitLocationReference(String reference, PDFont f, float size, float maxW) throws IOException {
            List<String> parts = new ArrayList<>();
            String remaining = reference;

            while (!remaining.isEmpty()) {
                if (textWidth(remaining, f, size) <= maxW) {
                    parts.add(remaining);
                    break;
                }

                int cut = findBestLocationWrapCut(remaining, f, size, maxW);
                parts.add(remaining.substring(0, cut).trim());
                remaining = remaining.substring(cut).trim();
            }

            return parts;
        }

        private List<String> splitLongToken(String token, PDFont f, float size, float maxW) throws IOException {
            List<String> parts = new ArrayList<>();
            String remaining = token;
            while (!remaining.isEmpty()) {
                int cut = findBestWrapCut(remaining, f, size, maxW);
                if (cut <= 0) {
                    cut = Math.min(remaining.length(), 1);
                }
                parts.add(remaining.substring(0, cut));
                remaining = remaining.substring(cut);
            }
            return parts;
        }

        private List<String> ensureLinesFit(List<String> lines, PDFont f, float size, float maxW) throws IOException {
            List<String> fitted = new ArrayList<>();
            for (String line : lines) {
                String value = line == null ? "" : line.trim();
                if (value.isEmpty()) {
                    fitted.add("");
                    continue;
                }

                if (textWidth(value, f, size) <= maxW) {
                    fitted.add(value);
                    continue;
                }

                fitted.addAll(splitLongToken(value, f, size, maxW));
            }
            return fitted.isEmpty() ? List.of("") : fitted;
        }

        private int findBestWrapCut(String text, PDFont f, float size, float maxW) throws IOException {
            if (text == null || text.isBlank()) {
                return 0;
            }

            float safeMaxW = maxW * 0.92f;
            int best = 1;
            int preferred = 1;
            for (int i = 1; i <= text.length(); i++) {
                String candidate = text.substring(0, i);
                float width = textWidth(candidate, f, size);
                if (width <= safeMaxW) {
                    best = i;
                    if (isPreferredWrapBreak(text.charAt(i - 1))) {
                        preferred = i;
                    }
                } else {
                    break;
                }
            }

            if (preferred > 1) {
                return preferred;
            }
            if (best > 1) {
                return best;
            }

            int cut = text.length();
            while (cut > 1 && textWidth(text.substring(0, cut), f, size) > safeMaxW) {
                cut--;
            }
            return Math.max(1, cut);
        }

        private int findBestLocationWrapCut(String text, PDFont f, float size, float maxW) throws IOException {
            float safeMaxW = maxW * 0.96f;
            int slashCut = 0;
            int punctuationCut = 0;
            int hardCut = 1;

            for (int i = 1; i <= text.length(); i++) {
                String candidate = text.substring(0, i);
                if (textWidth(candidate, f, size) > safeMaxW) {
                    break;
                }
                hardCut = i;

                char ch = text.charAt(i - 1);
                if (ch == '/' || ch == '\\') {
                    slashCut = i;
                } else if (ch == ',' || ch == ';' || ch == ' ') {
                    punctuationCut = i;
                }
            }

            if (slashCut > 0) {
                return slashCut;
            }
            if (punctuationCut > 0) {
                return punctuationCut;
            }
            return Math.max(1, hardCut);
        }

        private boolean isPreferredWrapBreak(char ch) {
            return Character.isWhitespace(ch)
                    || ch == '/'
                    || ch == '\\'
                    || ch == ','
                    || ch == ';'
                    || ch == ':'
                    || ch == '.'
                    || ch == '-'
                    || ch == '_'
                    || ch == '='
                    || ch == '$'
                    || ch == '{'
                    || ch == '}'
                    || ch == ')'
                    || ch == ']'
                    || ch == '}';
        }

        private boolean isLocationColumn(String header) {
            String normalized = header == null ? "" : header.toLowerCase(Locale.ROOT).trim();
            return normalized.equals("location") || normalized.contains("location");
        }

        private String headerAt(List<String> headers, int index) {
            if (headers == null || index < 0 || index >= headers.size()) {
                return "";
            }
            return headers.get(index);
        }

        private float textWidth(String text, PDFont f, float size) throws IOException {
            try {
                return f.getStringWidth(text) / 1000f * size;
            } catch (Exception e) {
                return text.length() * size * 0.5f;
            }
        }

        private float sumW(float[] w, int cols) {
            float s = 0; for (int i = 0; i < cols && i < w.length; i++) s += w[i]; return s;
        }

        void finish() throws IOException { closeStream(); }

        private void checkBreak(float needed) throws IOException {
            if (y - needed < MARGIN) newPage();
        }

        private void newPage() throws IOException {
            closeStream();
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);
            pageW = page.getMediaBox().getWidth();
            pageH = page.getMediaBox().getHeight();
            y     = pageH - MARGIN;
            cs    = new PDPageContentStream(doc, page);
            cs.setLeading(LEADING);
            cs.setNonStrokingColor(cr, cg, cb);
            cs.beginText(); cs.newLineAtOffset(MARGIN, y);
            textMode = true;
        }

        private void closeStream() throws IOException {
            if (cs != null) {
                if (textMode) {
                    cs.endText();
                }
                cs.close();
                cs = null;
                textMode = false;
            }
        }

        private List<List<Seg>> wrapSegs(List<Seg> segs, float size) throws IOException {
            List<List<Seg>> lines   = new ArrayList<>();
            List<Seg>       current = new ArrayList<>();
            float usedW = 0, maxW = getContentWidth();

            for (Seg seg : segs) {
                PDFont f = seg.bold() ? bold : regular;
                String[] tokens = seg.text().split("(?<=\\s)|(?=\\s)", -1);
                StringBuilder buf = new StringBuilder();
                for (String tok : tokens) {
                    float tw;
                    try { tw = f.getStringWidth(tok) / 1000f * size; }
                    catch (Exception e) { tw = tok.length() * size * 0.5f; }
                    if (usedW + tw > maxW && !tok.isBlank() && usedW > 0) {
                        if (!buf.isEmpty()) { current.add(new Seg(buf.toString(), seg.bold())); buf = new StringBuilder(); }
                        lines.add(current); current = new ArrayList<>(); usedW = 0;
                    }
                    buf.append(tok); usedW += tw;
                }
                if (!buf.isEmpty()) current.add(new Seg(buf.toString(), seg.bold()));
            }
            if (!current.isEmpty()) lines.add(current);
            if (lines.isEmpty()) lines.add(List.of(new Seg("", false)));
            return lines;
        }
    }


    private PDFont loadFont(PDDocument document, String path) throws IOException {
        InputStream is = getClass().getResourceAsStream(path);
        if (is == null) {
            log.warn("Font not found at '{}', falling back to LiberationSans", path);
            is = PDType0Font.class.getResourceAsStream("/org/apache/pdfbox/resources/ttf/LiberationSans-Regular.ttf");
        }
        if (is == null) throw new IOException("Cannot load any font for: " + path);
        try (InputStream s = is) { return PDType0Font.load(document, s); }
    }

    private PDImageXObject loadLogo(PDDocument document) throws IOException {
        try (InputStream is = getClass().getResourceAsStream("/logo.png")) {
            if (is == null) {
                log.warn("logo.png not found in resources, header will be text-only");
                return null;
            }

            BufferedImage image = ImageIO.read(is);
            if (image == null) {
                log.warn("logo.png could not be decoded, header will be text-only");
                return null;
            }

            return LosslessFactory.createFromImage(document, image);
        }
    }

    private byte[] toBytes(PDDocument document) throws IOException {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            document.save(baos); return baos.toByteArray();
        }
    }

    private String resolveRepoFullName(Feedback feedback) {
        if (feedback.getRepoFullName() != null && !feedback.getRepoFullName().isBlank())
            return feedback.getRepoFullName();
        if (feedback.getRepository() != null) return feedback.getRepository().getFullName();
        return null;
    }

    private String safe(String v) { return v == null || v.isBlank() ? "-" : v; }
}
