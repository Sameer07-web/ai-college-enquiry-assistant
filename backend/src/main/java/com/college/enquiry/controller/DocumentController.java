package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.RagDtos.DocumentSummaryResponse;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.DocumentService;
import com.college.enquiry.service.DocumentService.DownloadedDocument;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * College-scoped document knowledge-base endpoints (F-07, H-01..H-05, I-06).
 */
@RestController
@RequestMapping("/api/v1/colleges/{collegeSlug}/documents")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<DocumentSummaryResponse>> uploadDocument(
            @PathVariable("collegeSlug") String collegeSlug,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "category", required = false, defaultValue = "GENERAL") String category,
            @AuthenticationPrincipal UserPrincipal principal) {
        DocumentSummaryResponse response = documentService.uploadDocument(
                collegeSlug, principal, file, category);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Document ingested and indexed", response));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<DocumentSummaryResponse>>> listDocuments(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                documentService.listDocuments(collegeSlug, principal)));
    }

    @GetMapping("/{documentId}/download")
    public ResponseEntity<byte[]> downloadDocument(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("documentId") String documentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        DownloadedDocument doc = documentService.downloadDocument(collegeSlug, documentId, principal);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename(doc.filename()).build());
        headers.set("X-Content-Type-Options", "nosniff");
        return ResponseEntity.ok().headers(headers).body(doc.bytes());
    }

    @PostMapping("/{documentId}/reprocess")
    public ResponseEntity<ApiResponse<DocumentSummaryResponse>> reprocessDocument(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("documentId") String documentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        DocumentSummaryResponse response = documentService.reprocessDocument(collegeSlug, documentId, principal);
        return ResponseEntity.ok(ApiResponse.success("Document reprocessed and re-indexed", response));
    }

    @DeleteMapping("/{documentId}")
    public ResponseEntity<ApiResponse<Void>> deleteDocument(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("documentId") String documentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        documentService.deleteDocument(collegeSlug, documentId, principal);
        return ResponseEntity.ok(ApiResponse.success("Document deleted from knowledge base", null));
    }
}
