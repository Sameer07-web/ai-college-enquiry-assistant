package com.college.enquiry.service;

import com.college.enquiry.dto.Phase6GovernanceDtos.StudentDocumentItem;
import com.college.enquiry.entity.StudentDocument;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.rag.DocumentStorageService;
import com.college.enquiry.rag.PdfDocumentProcessor;
import com.college.enquiry.rag.PdfDocumentProcessor.ValidatedPdf;
import com.college.enquiry.repository.StudentDocumentRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

/**
 * Manages the student's private personal document vault (C-06).
 * Files are strictly stored under {@code students/{user_pk_id}/{document_id}.pdf}
 * and are NEVER chunked, embedded, or pushed into institutional Qdrant collections.
 */
@Service
public class StudentDocumentService {

    private final StudentDocumentRepository studentDocumentRepository;
    private final UserRepository userRepository;
    private final PdfDocumentProcessor pdfProcessor;
    private final DocumentStorageService storageService;

    public StudentDocumentService(
            StudentDocumentRepository studentDocumentRepository,
            UserRepository userRepository,
            PdfDocumentProcessor pdfProcessor,
            DocumentStorageService storageService) {
        this.studentDocumentRepository = studentDocumentRepository;
        this.userRepository = userRepository;
        this.pdfProcessor = pdfProcessor;
        this.storageService = storageService;
    }

    public record DownloadedStudentDocument(String filename, String contentType, byte[] bytes) {
    }

    @Transactional(readOnly = true)
    public List<StudentDocumentItem> listPersonalDocuments(UserPrincipal principal) {
        requireUser(principal);
        return studentDocumentRepository.findByUser_IdOrderByCreatedAtDesc(principal.getId()).stream()
                .map(this::toItem)
                .toList();
    }

    @Transactional
    public StudentDocumentItem uploadPersonalDocument(
            UserPrincipal principal,
            MultipartFile file,
            String title,
            String notes) {
        requireUser(principal);
        ValidatedPdf validated = pdfProcessor.validatePdfUpload(file);
        String documentId = UUID.randomUUID().toString();
        String storageKey = storageService.buildStudentStorageKey(principal.getId(), documentId);
        storageService.save(storageKey, validated.bytes());

        String normalizedTitle = title != null && !title.isBlank()
                ? truncate(title.trim(), 150)
                : truncate(validated.sanitizedFilename(), 150);
        String normalizedNotes = notes != null && !notes.isBlank()
                ? truncate(notes.trim(), 500)
                : null;

        User owner = userRepository.getReferenceById(principal.getId());
        StudentDocument saved = studentDocumentRepository.save(new StudentDocument(
                documentId,
                owner,
                validated.sanitizedFilename(),
                normalizedTitle,
                normalizedNotes,
                storageKey,
                "application/pdf",
                validated.fileSizeBytes(),
                validated.contentHash()
        ));
        return toItem(saved);
    }

    @Transactional(readOnly = true)
    public DownloadedStudentDocument downloadPersonalDocument(UserPrincipal principal, String documentId) {
        requireUser(principal);
        StudentDocument doc = studentDocumentRepository.findByDocumentIdAndUser_Id(documentId, principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Personal document not found"));
        byte[] bytes = storageService.load(doc.getStorageKey());
        return new DownloadedStudentDocument(doc.getFilename(), doc.getContentType(), bytes);
    }

    @Transactional
    public void deletePersonalDocument(UserPrincipal principal, String documentId) {
        requireUser(principal);
        StudentDocument doc = studentDocumentRepository.findByDocumentIdAndUser_Id(documentId, principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Personal document not found"));
        studentDocumentRepository.delete(doc);
        storageService.deleteIfExists(doc.getStorageKey());
    }

    private void requireUser(UserPrincipal principal) {
        if (principal == null || principal.getId() == null) {
            throw new AccessDeniedException("Authentication is required");
        }
    }

    private StudentDocumentItem toItem(StudentDocument d) {
        return new StudentDocumentItem(
                d.getDocumentId(),
                d.getTitle(),
                d.getFilename(),
                d.getNotes(),
                d.getFileSizeBytes(),
                d.getContentHash(),
                d.getCreatedAt()
        );
    }

    private String truncate(String val, int max) {
        return val.length() <= max ? val : val.substring(0, max);
    }
}
