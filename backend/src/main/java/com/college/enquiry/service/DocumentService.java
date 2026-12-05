package com.college.enquiry.service;

import com.college.enquiry.dto.RagDtos.DocumentSummaryResponse;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.DocumentCategory;
import com.college.enquiry.entity.DocumentChunkEntity;
import com.college.enquiry.entity.DocumentEntity;
import com.college.enquiry.entity.DocumentProcessingJob;
import com.college.enquiry.entity.DocumentStatus;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.rag.DocumentStorageService;
import com.college.enquiry.rag.PdfDocumentProcessor;
import com.college.enquiry.rag.PdfDocumentProcessor.ExtractionResult;
import com.college.enquiry.rag.TenantVectorStoreService;
import com.college.enquiry.rag.TenantVectorStoreService.IndexableChunk;
import com.college.enquiry.repository.DocumentChunkRepository;
import com.college.enquiry.repository.DocumentProcessingJobRepository;
import com.college.enquiry.repository.DocumentRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.TenantAccessService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Manages tenant-scoped knowledge-base PDF ingestion, PDFBox chunking,
 * Qdrant/VectorStore indexing, reprocessing, authorized downloads, and cascading cleanup.
 */
@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final TenantAccessService tenantAccessService;
    private final DocumentRepository documentRepository;
    private final DocumentChunkRepository chunkRepository;
    private final DocumentProcessingJobRepository jobRepository;
    private final UserRepository userRepository;
    private final PdfDocumentProcessor pdfProcessor;
    private final DocumentStorageService storageService;
    private final TenantVectorStoreService vectorStoreService;
    private final TenantGovernanceService tenantGovernanceService;
    private final AuditService auditService;
    private final TransactionTemplate readCommittedTx;
    private final TransactionTemplate requiresNewTx;

    public DocumentService(
            TenantAccessService tenantAccessService,
            DocumentRepository documentRepository,
            DocumentChunkRepository chunkRepository,
            DocumentProcessingJobRepository jobRepository,
            UserRepository userRepository,
            PdfDocumentProcessor pdfProcessor,
            DocumentStorageService storageService,
            TenantVectorStoreService vectorStoreService,
            TenantGovernanceService tenantGovernanceService,
            AuditService auditService,
            PlatformTransactionManager transactionManager) {
        this.tenantAccessService = tenantAccessService;
        this.documentRepository = documentRepository;
        this.chunkRepository = chunkRepository;
        this.jobRepository = jobRepository;
        this.userRepository = userRepository;
        this.pdfProcessor = pdfProcessor;
        this.storageService = storageService;
        this.vectorStoreService = vectorStoreService;
        this.tenantGovernanceService = tenantGovernanceService;
        this.auditService = auditService;

        this.readCommittedTx = new TransactionTemplate(transactionManager);
        this.readCommittedTx.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);

        this.requiresNewTx = new TransactionTemplate(transactionManager);
        this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.requiresNewTx.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
    }

    public DocumentSummaryResponse uploadDocument(
            String collegeSlug,
            UserPrincipal principal,
            MultipartFile file,
            String rawCategory) {
        tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        DocumentCategory category = DocumentCategory.fromString(rawCategory);
        String documentId = UUID.randomUUID().toString();

        ExtractionResult extraction = pdfProcessor.validateAndExtract(documentId, file);
        byte[] pdfBytes;
        try {
            pdfBytes = file.getBytes();
        } catch (Exception ex) {
            throw new IllegalArgumentException("Unable to read uploaded PDF file", ex);
        }

        Phase1UploadState phase1 = readCommittedTx.execute(status -> {
            College authCollege = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
            tenantGovernanceService.enforceDocumentUploadQuota(authCollege, extraction.fileSizeBytes());

            String storageKey = storageService.buildStorageKey(authCollege.getId(), documentId);
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int completionStatus) {
                        if (completionStatus != STATUS_COMMITTED) {
                            deleteFileQuietly(storageKey);
                        }
                    }
                });
            }
            try {
                storageService.save(storageKey, pdfBytes);
            } catch (RuntimeException saveEx) {
                deleteFileQuietly(storageKey);
                throw saveEx;
            }

            User uploader = userRepository.getReferenceById(principal.getId());
            DocumentEntity doc = new DocumentEntity(
                    documentId,
                    authCollege,
                    uploader,
                    extraction.sanitizedFilename(),
                    storageKey,
                    "application/pdf",
                    extraction.fileSizeBytes(),
                    extraction.contentHash(),
                    category
            );
            doc.setStatus(DocumentStatus.PROCESSING);
            doc = documentRepository.saveAndFlush(doc);

            DocumentProcessingJob job = jobRepository.saveAndFlush(new DocumentProcessingJob(
                    UUID.randomUUID().toString(),
                    doc,
                    authCollege,
                    "INGEST",
                    "PROCESSING"
            ));
            return new Phase1UploadState(
                    authCollege.getId(),
                    doc.getId(),
                    doc.getDocumentId(),
                    job.getId(),
                    doc.getFilename(),
                    category.name()
            );
        });

        return executeIndexingAndCommit(
                phase1.collegePkId(),
                phase1.docPkId(),
                phase1.documentId(),
                phase1.jobPkId(),
                phase1.filename(),
                phase1.categoryName(),
                principal,
                extraction,
                List.of(),
                "DOCUMENT_UPLOADED",
                "Uploaded " + phase1.filename() + " (" + phase1.categoryName() + ")"
        );
    }

    @Transactional(readOnly = true)
    public List<DocumentSummaryResponse> listDocuments(String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        return documentRepository.findByCollege_IdOrderByCreatedAtDesc(college.getId())
                .stream()
                .map(d -> toSummary(d, college))
                .toList();
    }

    public record DownloadedDocument(String filename, String contentType, byte[] bytes) {
    }

    @Transactional(readOnly = true)
    public DownloadedDocument downloadDocument(String collegeSlug, String documentId, UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        DocumentEntity doc = documentRepository.findByDocumentIdAndCollege_Id(documentId, college.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        byte[] bytes = storageService.load(doc.getStorageKey());
        return new DownloadedDocument(doc.getFilename(), doc.getContentType(), bytes);
    }

    public DocumentSummaryResponse reprocessDocument(String collegeSlug, String documentId, UserPrincipal principal) {
        Phase1ReprocessState phase1 = readCommittedTx.execute(status -> {
            College authCollege = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
            DocumentEntity doc = documentRepository.findByDocumentIdAndCollege_Id(documentId, authCollege.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Document not found"));

            List<String> existingChunkIds = chunkRepository.findByDocument_IdOrderByChunkIndexAsc(doc.getId())
                    .stream()
                    .map(DocumentChunkEntity::getChunkId)
                    .toList();
            chunkRepository.deleteByDocument_Id(doc.getId());
            chunkRepository.flush();

            doc.setStatus(DocumentStatus.PROCESSING);
            doc.setPageCount(0);
            doc.setChunkCount(0);
            doc.setErrorMessage(null);
            doc = documentRepository.saveAndFlush(doc);

            DocumentProcessingJob job = jobRepository.saveAndFlush(new DocumentProcessingJob(
                    UUID.randomUUID().toString(),
                    doc,
                    authCollege,
                    "REPROCESS",
                    "PROCESSING"
            ));
            return new Phase1ReprocessState(
                    authCollege.getId(),
                    doc.getId(),
                    doc.getDocumentId(),
                    job.getId(),
                    doc.getFilename(),
                    doc.getCategory().name(),
                    doc.getStorageKey(),
                    doc.getContentHash(),
                    existingChunkIds
            );
        });

        try {
            vectorStoreService.deleteByDocument(phase1.collegePkId(), phase1.documentId(), phase1.existingChunkIds());
            byte[] pdfBytes = storageService.load(phase1.storageKey());
            ExtractionResult extraction = pdfProcessor.extractChunks(
                    phase1.documentId(), phase1.filename(), pdfBytes, phase1.contentHash());

            return executeIndexingAndCommit(
                    phase1.collegePkId(),
                    phase1.docPkId(),
                    phase1.documentId(),
                    phase1.jobPkId(),
                    phase1.filename(),
                    phase1.categoryName(),
                    principal,
                    extraction,
                    phase1.existingChunkIds(),
                    "DOCUMENT_REPROCESSED",
                    "Reprocessed " + phase1.filename() + " (" + phase1.categoryName() + ")"
            );
        } catch (RuntimeException ex) {
            cleanupVectorsQuietly(phase1.collegePkId(), phase1.documentId(), phase1.existingChunkIds());
            persistIndexingFailure(phase1.docPkId(), phase1.jobPkId(), ex);
            throw ex;
        }
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteDocument(String collegeSlug, String documentId, UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        DocumentEntity doc = documentRepository.findByDocumentIdAndCollege_Id(documentId, college.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));

        List<String> existingChunkIds = chunkRepository.findByDocument_IdOrderByChunkIndexAsc(doc.getId())
                .stream()
                .map(DocumentChunkEntity::getChunkId)
                .toList();

        Long collegePkId = college.getId();
        String collegePublicId = college.getCollegeId();
        String storageKey = doc.getStorageKey();

        chunkRepository.deleteByDocument_Id(doc.getId());
        jobRepository.deleteByDocument_Id(doc.getId());
        documentRepository.delete(doc);
        documentRepository.flush();
        auditService.recordCollegeEvent(
                college, principal, "DOCUMENT_DELETED", "DOCUMENT", documentId,
                "Deleted KB document " + doc.getFilename()
        );

        Runnable cleanupExternalArtifacts = () -> {
            cleanupVectorsQuietly(collegePkId, documentId, existingChunkIds);
            deleteFileQuietly(storageKey);
            log.info("Deleted document {} and {} vectors for college {}", documentId, existingChunkIds.size(), collegePublicId);
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    cleanupExternalArtifacts.run();
                }
            });
        } else {
            cleanupExternalArtifacts.run();
        }
    }

    private DocumentSummaryResponse executeIndexingAndCommit(
            Long collegePkId,
            Long docPkId,
            String documentId,
            Long jobPkId,
            String filename,
            String categoryName,
            UserPrincipal principal,
            ExtractionResult extraction,
            List<String> priorChunkIds,
            String auditAction,
            String auditDetail) {
        List<IndexableChunk> vectorChunks = new ArrayList<>(extraction.chunks().size());
        List<String> plannedChunkIds = new ArrayList<>(extraction.chunks().size());
        for (PdfDocumentProcessor.ExtractedChunk chunk : extraction.chunks()) {
            plannedChunkIds.add(chunk.chunkId());
            vectorChunks.add(new IndexableChunk(
                    chunk.chunkId(),
                    chunk.chunkIndex(),
                    chunk.pageNumber(),
                    documentId,
                    filename,
                    categoryName,
                    chunk.content()
            ));
        }

        try {
            vectorStoreService.indexChunks(collegePkId, vectorChunks);

            return readCommittedTx.execute(status -> {
                DocumentEntity doc = documentRepository.findById(docPkId)
                        .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
                DocumentProcessingJob job = jobRepository.findById(jobPkId)
                        .orElseThrow(() -> new ResourceNotFoundException("Document processing job not found"));
                College college = doc.getCollege();

                List<DocumentChunkEntity> chunkEntities = new ArrayList<>(extraction.chunks().size());
                for (PdfDocumentProcessor.ExtractedChunk chunk : extraction.chunks()) {
                    chunkEntities.add(new DocumentChunkEntity(
                            chunk.chunkId(),
                            doc,
                            college,
                            chunk.chunkIndex(),
                            chunk.pageNumber(),
                            chunk.content()
                    ));
                }
                chunkRepository.saveAll(chunkEntities);

                doc.setStatus(DocumentStatus.INDEXED);
                doc.setPageCount(extraction.pageCount());
                doc.setChunkCount(chunkEntities.size());
                doc.setErrorMessage(null);
                doc = documentRepository.save(doc);

                job.setStatus("COMPLETED");
                job.setAttemptCount(job.getAttemptCount() + 1);
                job.setLastError(null);
                jobRepository.save(job);

                auditService.recordCollegeEvent(
                        college, principal, auditAction, "DOCUMENT", doc.getDocumentId(), auditDetail
                );
                return toSummary(doc, college);
            });
        } catch (RuntimeException ex) {
            Set<String> candidateIds = new LinkedHashSet<>(priorChunkIds);
            candidateIds.addAll(plannedChunkIds);
            cleanupVectorsQuietly(collegePkId, documentId, new ArrayList<>(candidateIds));
            persistIndexingFailure(docPkId, jobPkId, ex);
            throw ex;
        }
    }

    private void persistIndexingFailure(Long docPkId, Long jobPkId, Exception ex) {
        String errorMessage = truncateErrorMessage(ex);
        requiresNewTx.executeWithoutResult(status -> {
            chunkRepository.deleteByDocument_Id(docPkId);
            chunkRepository.flush();

            DocumentEntity failedDoc = documentRepository.findById(docPkId).orElse(null);
            if (failedDoc != null) {
                failedDoc.setStatus(DocumentStatus.FAILED);
                failedDoc.setPageCount(0);
                failedDoc.setChunkCount(0);
                failedDoc.setErrorMessage(errorMessage);
                documentRepository.save(failedDoc);
            }

            DocumentProcessingJob failedJob = jobRepository.findById(jobPkId).orElse(null);
            if (failedJob != null) {
                failedJob.setStatus("FAILED");
                failedJob.setAttemptCount(failedJob.getAttemptCount() + 1);
                failedJob.setLastError(errorMessage);
                jobRepository.save(failedJob);
            }
        });
    }

    private String truncateErrorMessage(Exception ex) {
        String msg = ex != null && ex.getMessage() != null && !ex.getMessage().isBlank()
                ? ex.getMessage()
                : "Indexing failed";
        return msg.length() > 490 ? msg.substring(0, 490) : msg;
    }

    private void cleanupVectorsQuietly(Long collegePkId, String documentId, List<String> chunkIds) {
        try {
            vectorStoreService.deleteByDocument(collegePkId, documentId, chunkIds);
        } catch (RuntimeException cleanupEx) {
            log.warn("Best-effort vector cleanup failed for document {} (collegePk={}): {}",
                    documentId, collegePkId, cleanupEx.getMessage());
        }
    }

    private void deleteFileQuietly(String storageKey) {
        try {
            storageService.deleteIfExists(storageKey);
        } catch (RuntimeException cleanupEx) {
            log.warn("Best-effort disk cleanup failed for storageKey {}: {}", storageKey, cleanupEx.getMessage());
        }
    }

    private record Phase1UploadState(
            Long collegePkId,
            Long docPkId,
            String documentId,
            Long jobPkId,
            String filename,
            String categoryName) {
    }

    private record Phase1ReprocessState(
            Long collegePkId,
            Long docPkId,
            String documentId,
            Long jobPkId,
            String filename,
            String categoryName,
            String storageKey,
            String contentHash,
            List<String> existingChunkIds) {
    }

    private DocumentSummaryResponse toSummary(DocumentEntity doc, College college) {
        return new DocumentSummaryResponse(
                doc.getDocumentId(),
                college.getCollegeId(),
                doc.getFilename(),
                doc.getContentType(),
                doc.getFileSizeBytes(),
                doc.getContentHash(),
                doc.getCategory().name(),
                doc.getStatus().name(),
                doc.getPageCount(),
                doc.getChunkCount(),
                doc.getErrorMessage(),
                doc.getCreatedAt(),
                doc.getUpdatedAt()
        );
    }
}
