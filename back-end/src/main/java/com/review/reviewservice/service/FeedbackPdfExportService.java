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
import org.commonmark.ext.gfm.tables.*;
import org.commonmark.node.*;
import org.commonmark.parser.Parser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.*;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;


@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FeedbackPdfExportService {

    private static final float FONT_SIZE = 10.5f;
    private static final float H1_SIZE   = 19f;
    private static final float H2_SIZE   = 15f;
    private static final float H3_SIZE   = 12.5f;
    private static final float CODE_SIZE = 9.5f;
    private static final float META_SIZE = 10f;
    private static final float LEADING   = 17f;
    private static final float MARGIN    = 50f;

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

            PageWriter w = new PageWriter(document, regular, bold);
            writeHeader(w, feedback);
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


    private void writeHeader(PageWriter w, Feedback feedback) throws IOException {

        w.drawFilledRect(MARGIN, w.getY() - 4, w.getContentWidth(), H2_SIZE + 8, C_ACCENT);
        w.setColor(1f, 1f, 1f);
        w.writeBoldLine("  Feedback Export", H2_SIZE);
        w.setColor(C_BODY);
        w.skipPx(8);

        w.setColor(C_META);
        metaRow(w, "Repository", safe(resolveRepoFullName(feedback)));
        metaRow(w, "Type",       safe(feedback.getFeedbackType() != null ? feedback.getFeedbackType().name() : null));
        metaRow(w, "Author",     safe(feedback.getPrAuthorUsername()));
        metaRow(w, "Date",       feedback.getCreatedAt() != null ? DATE_FMT.format(feedback.getCreatedAt()) : "-");
        metaRow(w, "Model",      safe(feedback.getModel()));

        if (feedback.getFeedbackType() == FeedbackType.PR_REVIEW && feedback.getPrId() != null)
            metaRow(w, "PR ID", String.valueOf(feedback.getPrId()));
        if (feedback.getFeedbackType() == FeedbackType.PUSH_REVIEW && feedback.getCommitHash() != null)
            metaRow(w, "Commit", feedback.getCommitHash());
        if (feedback.getBranch() != null && !feedback.getBranch().isBlank())
            metaRow(w, "Branch", feedback.getBranch());

        w.setColor(C_BODY);
        w.skipPx(6);
        w.drawHRule(C_RULE);
        w.skipPx(10);
    }

    private void metaRow(PageWriter w, String label, String value) throws IOException {
        w.writeWrappedSegs(List.of(
                new Seg(String.format("%-12s  ", label), true),
                new Seg(norm(value), false)), META_SIZE);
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
                w.skipPx(8);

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
        float rowH = FONT_SIZE + 10f;
        if (w.getY() - rowH * (rows.size() + 1) < MARGIN + 20) w.forceNewPage();
        w.drawTable(headers, rows, cols, cw, rowH);
    }

    private float[] colWidths(List<String> hdr, List<List<String>> rows, int cols, float total) {
        int[] mx = new int[cols];
        for (int c = 0; c < cols; c++) mx[c] = c < hdr.size() ? hdr.get(c).length() : 1;
        for (List<String> row : rows)
            for (int c = 0; c < cols && c < row.size(); c++) mx[c] = Math.max(mx[c], row.get(c).length());
        int sum = 0; for (int v : mx) sum += v; if (sum == 0) sum = cols;
        float[] w = new float[cols];
        float minW = total * 0.08f;
        for (int c = 0; c < cols; c++) w[c] = Math.max(minW, total * (float) mx[c] / sum);
        float s = 0; for (float v : w) s += v;
        for (int c = 0; c < cols; c++) w[c] = w[c] / s * total;
        return w;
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
        w.skipPx(8);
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

        PageWriter(PDDocument doc, PDFont regular, PDFont bold) throws IOException {
            this.doc = doc; this.regular = regular; this.bold = bold;
            newPage();
        }

        float getY()            { return y; }
        float getContentWidth() { return pageW - 2 * MARGIN; }

        void setColor(float[] rgb) throws IOException { setColor(rgb[0], rgb[1], rgb[2]); }
        void setColor(float r, float g, float b) throws IOException {
            cr = r; cg = g; cb = b;
            cs.endText(); cs.setNonStrokingColor(r, g, b); cs.beginText();
            cs.newLineAtOffset(MARGIN, y);
        }

        void writeBoldLine(String text, float size) throws IOException {
            checkBreak(size + 4);
            cs.setFont(bold, size);
            cs.showText(text == null ? "" : text);
            cs.newLine(); y -= LEADING;
        }

        void writeRegularLine(String text, float size) throws IOException {
            checkBreak(size + 4);
            cs.setFont(regular, size);
            cs.showText(text == null ? "" : text);
            cs.newLine(); y -= LEADING;
        }

        void writeWrappedSegs(List<Seg> segs, float size) throws IOException {
            for (List<Seg> line : wrapSegs(segs, size)) {
                checkBreak(size + 4);
                for (Seg seg : line) {
                    cs.setFont(seg.bold() ? bold : regular, size);
                    if (!seg.text().isEmpty()) cs.showText(seg.text());
                }
                cs.newLine(); y -= LEADING;
            }
        }

        void skipPx(float px) throws IOException {
            if (y - px < MARGIN) { newPage(); return; }
            cs.endText(); y -= px; cs.beginText(); cs.newLineAtOffset(MARGIN, y);
        }

        void drawHRule(float[] color) throws IOException {
            cs.endText();
            cs.setStrokingColor(color[0], color[1], color[2]);
            cs.setLineWidth(0.4f);
            cs.moveTo(MARGIN, y); cs.lineTo(pageW - MARGIN, y); cs.stroke();
            y -= 2;
            cs.beginText(); cs.newLineAtOffset(MARGIN, y);
        }

        void drawFilledRect(float x, float ry, float rw, float rh, float[] color) throws IOException {
            cs.endText();
            cs.setNonStrokingColor(color[0], color[1], color[2]);
            cs.addRect(x, ry, rw, rh); cs.fill();
            cs.setNonStrokingColor(cr, cg, cb);
            cs.beginText(); cs.newLineAtOffset(MARGIN, y);
        }

        void forceNewPage() throws IOException { newPage(); }

        void drawTable(List<String> headers, List<List<String>> rows,
                       int cols, float[] cw, float rowH) throws IOException {
            cs.endText();
            float sx = MARGIN, sy = y, tw = sumW(cw, cols);

            cs.setNonStrokingColor(C_TH_BG[0], C_TH_BG[1], C_TH_BG[2]);
            cs.addRect(sx, sy - rowH, tw, rowH); cs.fill();
            float cx = sx;
            for (int c = 0; c < cols; c++) {
                cellText(c < headers.size() ? headers.get(c) : "", cx + 5, sy - rowH + 4, cw[c] - 10, bold, FONT_SIZE - 0.5f);
                cx += cw[c];
            }

            float curY = sy - rowH;
            for (int r = 0; r < rows.size(); r++) {
                if (r % 2 == 0) {
                    cs.setNonStrokingColor(C_TR_ALT[0], C_TR_ALT[1], C_TR_ALT[2]);
                    cs.addRect(sx, curY - rowH, tw, rowH); cs.fill();
                }
                cx = sx;
                List<String> row = rows.get(r);
                for (int c = 0; c < cols; c++) {
                    cellText(c < row.size() ? row.get(c) : "", cx + 5, curY - rowH + 4, cw[c] - 10, regular, FONT_SIZE - 0.5f);
                    cx += cw[c];
                }
                curY -= rowH;
            }

            // Grid
            cs.setStrokingColor(C_TABLE_BORDER[0], C_TABLE_BORDER[1], C_TABLE_BORDER[2]);
            cs.setLineWidth(0.4f);
            for (int i = 0; i <= rows.size() + 1; i++) {
                float ly = sy - i * rowH;
                cs.moveTo(sx, ly); cs.lineTo(sx + tw, ly); cs.stroke();
            }
            float vx = sx;
            for (int c = 0; c <= cols; c++) {
                cs.moveTo(vx, sy); cs.lineTo(vx, curY); cs.stroke();
                if (c < cols) vx += cw[c];
            }

            y = curY;
            cs.setNonStrokingColor(cr, cg, cb);
            cs.beginText(); cs.newLineAtOffset(MARGIN, y);
        }

        private void cellText(String text, float x, float baseY, float maxW, PDFont f, float size)
                throws IOException {
            if (text == null || text.isBlank()) return;
            String fit = fitText(text, maxW, f, size);
            cs.setNonStrokingColor(0.10f, 0.10f, 0.10f);
            cs.setFont(f, size);
            cs.beginText(); cs.newLineAtOffset(x, baseY); cs.showText(fit); cs.endText();
        }

        private String fitText(String text, float maxW, PDFont f, float size) {
            try {
                if (f.getStringWidth(text) / 1000f * size <= maxW) return text;
                float sw = f.getStringWidth("...") / 1000f * size;
                while (!text.isEmpty() && f.getStringWidth(text) / 1000f * size + sw > maxW)
                    text = text.substring(0, text.length() - 1);
                return text + "...";
            } catch (Exception e) {
                return text.length() > 20 ? text.substring(0, 20) + "..." : text;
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
        }

        private void closeStream() throws IOException {
            if (cs != null) { cs.endText(); cs.close(); cs = null; }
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