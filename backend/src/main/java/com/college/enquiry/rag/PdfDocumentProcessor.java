package com.college.enquiry.rag;

import com.college.enquiry.config.AppProperties;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Validates uploaded PDFs (MIME type, size limit, {@code %PDF-} magic bytes),
 * extracts per-page text with Apache PDFBox, and produces overlapping chunks.
 */
@Service
public class PdfDocumentProcessor {

    private static final byte[] PDF_MAGIC_BYTES = "%PDF-".getBytes(StandardCharsets.US_ASCII);

    private final AppProperties appProperties;

    public PdfDocumentProcessor(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public record ExtractedChunk(String chunkId, int chunkIndex, int pageNumber, String content) {
    }

    public record ExtractionResult(
            String sanitizedFilename,
            String contentHash,
            long fileSizeBytes,
            int pageCount,
            List<ExtractedChunk> chunks) {
    }

    public record ValidatedPdf(
            String sanitizedFilename,
            String contentHash,
            long fileSizeBytes,
            byte[] bytes) {
    }

    public ExtractionResult validateAndExtract(String documentId, MultipartFile file) {
        ValidatedPdf validated = validatePdfUpload(file);
        return extractChunks(documentId, validated.sanitizedFilename(), validated.bytes(), validated.contentHash());
    }

    public ValidatedPdf validatePdfUpload(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded PDF file must not be empty");
        }

        long size = file.getSize();
        long maxBytes = appProperties.getRag().getMaxFileSizeBytes();
        if (size <= 0 || size > maxBytes) {
            throw new IllegalArgumentException("File size exceeds maximum allowed limit of " + maxBytes + " bytes");
        }

        String sanitizedFilename = sanitizeFilename(file.getOriginalFilename());
        if (!sanitizedFilename.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new IllegalArgumentException("Only PDF documents (.pdf) are supported");
        }
        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()
                && !contentType.equalsIgnoreCase("application/pdf")
                && !contentType.equalsIgnoreCase("application/x-pdf")
                && !contentType.equalsIgnoreCase("application/octet-stream")) {
            throw new IllegalArgumentException("Unsupported file content type for PDF upload");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new IllegalArgumentException("Unable to read uploaded file", ex);
        }

        if (bytes.length < PDF_MAGIC_BYTES.length
                || !Arrays.equals(bytes, 0, PDF_MAGIC_BYTES.length, PDF_MAGIC_BYTES, 0, PDF_MAGIC_BYTES.length)) {
            throw new IllegalArgumentException("File content is not a valid PDF header (%PDF-)");
        }

        String contentHash = sha256Hex(bytes);
        return new ValidatedPdf(sanitizedFilename, contentHash, size, bytes);
    }

    public ExtractionResult extractChunks(
            String documentId,
            String sanitizedFilename,
            byte[] pdfBytes,
            String contentHash) {
        List<ExtractedChunk> chunks = new ArrayList<>();
        int pageCount;

        try (PDDocument pdf = Loader.loadPDF(pdfBytes)) {
            if (pdf.isEncrypted()) {
                throw new IllegalArgumentException("Encrypted PDFs are not supported");
            }
            pageCount = pdf.getNumberOfPages();
            if (pageCount <= 0) {
                throw new IllegalArgumentException("PDF contains no pages");
            }

            PDFTextStripper stripper = new PDFTextStripper();
            int globalChunkIndex = 0;
            int chunkSize = appProperties.getRag().getChunkSizeChars();
            int overlap = Math.min(appProperties.getRag().getChunkOverlapChars(), chunkSize / 2);

            for (int page = 1; page <= pageCount; page++) {
                stripper.setStartPage(page);
                stripper.setEndPage(page);
                String pageText = normalizeWhitespace(stripper.getText(pdf));
                if (pageText.isBlank()) {
                    continue;
                }

                List<String> pageChunks = chunkText(pageText, chunkSize, overlap);
                for (String piece : pageChunks) {
                    String deterministicChunkId = UUID.nameUUIDFromBytes(
                            (documentId + ":" + globalChunkIndex).getBytes(StandardCharsets.UTF_8)
                    ).toString();
                    chunks.add(new ExtractedChunk(deterministicChunkId, globalChunkIndex, page, piece));
                    globalChunkIndex++;
                }
            }
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid or corrupted PDF document", ex);
        }

        if (chunks.isEmpty()) {
            throw new IllegalArgumentException("No extractable text found in PDF document");
        }

        return new ExtractionResult(sanitizedFilename, contentHash, pdfBytes.length, pageCount, chunks);
    }

    public List<String> chunkText(String text, int chunkSize, int overlap) {
        List<String> result = new ArrayList<>();
        if (text == null || text.isBlank()) {
            return result;
        }
        String normalized = text.trim();
        if (normalized.length() <= chunkSize) {
            result.add(normalized);
            return result;
        }

        int start = 0;
        while (start < normalized.length()) {
            int end = Math.min(start + chunkSize, normalized.length());
            if (end < normalized.length()) {
                int lastSpace = normalized.lastIndexOf(' ', end);
                if (lastSpace > start + (chunkSize / 2)) {
                    end = lastSpace;
                }
            }
            String segment = normalized.substring(start, end).trim();
            if (!segment.isEmpty()) {
                result.add(segment);
            }
            if (end >= normalized.length()) {
                break;
            }
            start = Math.max(end - overlap, start + 1);
        }
        return result;
    }

    private String normalizeWhitespace(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.replaceAll("\\s+", " ").trim();
    }

    private String sanitizeFilename(String originalFilename) {
        String name = originalFilename != null ? originalFilename.replace("\\", "/") : "document.pdf";
        int lastSlash = name.lastIndexOf('/');
        if (lastSlash >= 0) {
            name = name.substring(lastSlash + 1);
        }
        name = name.replaceAll("[^A-Za-z0-9._-]", "_").trim();
        if (name.isEmpty()) {
            name = "document.pdf";
        }
        if (name.length() > 250) {
            name = name.substring(0, 250);
        }
        return name;
    }

    private String sha256Hex(byte[] bytes) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
