package com.college.enquiry.rag;

import com.college.enquiry.config.AppProperties;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PdfDocumentProcessorAndVectorStoreUnitTests {

    private AppProperties defaultProps() {
        AppProperties props = new AppProperties();
        props.getRag().setChunkSizeChars(120);
        props.getRag().setChunkOverlapChars(20);
        props.getRag().setMaxFileSizeBytes(1024 * 1024);
        return props;
    }

    @Test
    @DisplayName("PDFBox extracts text per page, splits overlapping chunks, and rejects spoofed non-PDF files")
    void shouldExtractPdfChunksAndRejectInvalidFiles() throws Exception {
        PdfDocumentProcessor processor = new PdfDocumentProcessor(defaultProps());

        MockMultipartFile spoofedExt = new MockMultipartFile(
                "file",
                "evil.html",
                "application/pdf",
                "%PDF-1.4 fake extension".getBytes(StandardCharsets.UTF_8)
        );
        assertThatThrownBy(() -> processor.validateAndExtract(UUID.randomUUID().toString(), spoofedExt))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining(".pdf");

        MockMultipartFile spoofedFile = new MockMultipartFile(
                "file",
                "evil.pdf",
                "application/pdf",
                "NOT A REAL PDF FILE".getBytes(StandardCharsets.UTF_8)
        );
        assertThatThrownBy(() -> processor.validateAndExtract(UUID.randomUUID().toString(), spoofedFile))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("%PDF-");

        byte[] pdfBytes = createSamplePdf(List.of(
                "Undergraduate BTech admissions close on June 15. Merit scholarships cover 50 percent tuition fee.",
                "On-campus hostel fee is INR 95000 per academic year including dining plan."
        ));
        MockMultipartFile validPdf = new MockMultipartFile(
                "file",
                "../prospectus 2026.pdf",
                "application/pdf",
                pdfBytes
        );

        String docId = UUID.randomUUID().toString();
        PdfDocumentProcessor.ExtractionResult result = processor.validateAndExtract(docId, validPdf);

        assertThat(result.pageCount()).isEqualTo(2);
        assertThat(result.chunks()).hasSize(2);
        assertThat(result.chunks().get(0).pageNumber()).isEqualTo(1);
        assertThat(result.chunks().get(1).pageNumber()).isEqualTo(2);
        assertThat(result.sanitizedFilename()).doesNotContain("..").doesNotContain("/");
        assertThat(result.contentHash()).hasSize(64);
    }

    @Test
    @DisplayName("TenantVectorStoreService enforces mandatory college_pk_id isolation on index, search, and delete")
    void shouldIsolateVectorsByCollegePkIdAndFailClosedOnNull() {
        LocalHashEmbeddingModel embeddingModel = new LocalHashEmbeddingModel();
        InMemoryTenantVectorStore rawStore = new InMemoryTenantVectorStore(embeddingModel);
        TenantVectorStoreService service = new TenantVectorStoreService(rawStore);

        assertThatThrownBy(() -> service.search(null, "hostel fee", 5, 0.1))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service.buildTenantFilterExpression(null))
                .isInstanceOf(IllegalStateException.class);

        String chunkA = UUID.randomUUID().toString();
        String chunkB = UUID.randomUUID().toString();
        service.indexChunks(10L, List.of(new TenantVectorStoreService.IndexableChunk(
                chunkA, 0, 1, UUID.randomUUID().toString(), "alpha.pdf", "FEES",
                "College Alpha hostel fee is 95000 rupees per year."
        )));
        service.indexChunks(20L, List.of(new TenantVectorStoreService.IndexableChunk(
                chunkB, 0, 1, UUID.randomUUID().toString(), "beta.pdf", "FEES",
                "College Beta hostel fee is 140000 rupees per year."
        )));

        var alphaResults = service.search(10L, "hostel fee rupees", 5, 0.1);
        assertThat(alphaResults).hasSize(1);
        assertThat(alphaResults.get(0).getText()).contains("95000");

        var betaResults = service.search(20L, "hostel fee rupees", 5, 0.1);
        assertThat(betaResults).hasSize(1);
        assertThat(betaResults.get(0).getText()).contains("140000");

        service.deleteByDocument(10L, null, List.of(chunkA));
        assertThat(service.search(10L, "hostel fee rupees", 5, 0.1)).isEmpty();
        assertThat(service.search(20L, "hostel fee rupees", 5, 0.1)).hasSize(1);
    }

    public static byte[] createSamplePdf(List<String> pagesText) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            for (String pageText : pagesText) {
                PDPage page = new PDPage();
                doc.addPage(page);
                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    cs.beginText();
                    cs.setFont(font, 11);
                    cs.newLineAtOffset(50, 700);
                    cs.showText(pageText);
                    cs.endText();
                }
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
