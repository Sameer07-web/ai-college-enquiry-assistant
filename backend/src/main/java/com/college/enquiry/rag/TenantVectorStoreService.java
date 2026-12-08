package com.college.enquiry.rag;

import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Fail-closed tenant-isolated vector store wrapper around Spring AI {@link VectorStore}.
 * Every index, search, and delete operation requires a non-null immutable {@code college_pk_id}.
 */
@Service
public class TenantVectorStoreService {

    public static final String TENANT_PK_FIELD = "college_pk_id";

    private final VectorStore vectorStore;

    public TenantVectorStoreService(VectorStore vectorStore) {
        this.vectorStore = vectorStore;
    }

    public record IndexableChunk(
            String chunkId,
            int chunkIndex,
            int pageNumber,
            String documentId,
            String documentName,
            String category,
            String content) {
    }

    public void indexChunks(Long collegePkId, List<IndexableChunk> chunks) {
        requireCollegePkId(collegePkId);
        if (chunks == null || chunks.isEmpty()) {
            return;
        }
        List<Document> docs = new ArrayList<>(chunks.size());
        for (IndexableChunk chunk : chunks) {
            docs.add(Document.builder()
                    .id(chunk.chunkId())
                    .text(chunk.content())
                    .metadata(Map.of(
                            TENANT_PK_FIELD, String.valueOf(collegePkId),
                            "document_id", chunk.documentId(),
                            "document_name", chunk.documentName(),
                            "chunk_id", chunk.chunkId(),
                            "chunk_index", chunk.chunkIndex(),
                            "page_number", chunk.pageNumber(),
                            "category", chunk.category()
                    ))
                    .build());
        }
        vectorStore.add(docs);
    }

    public List<Document> search(Long collegePkId, String query, int topK, double similarityThreshold) {
        return search(collegePkId, query, topK, similarityThreshold, null);
    }

    public List<Document> search(
            Long collegePkId,
            String query,
            int topK,
            double similarityThreshold,
            String optionalCategory) {
        requireCollegePkId(collegePkId);
        FilterExpressionBuilder b = new FilterExpressionBuilder();
        var filterExpr = (optionalCategory != null && !optionalCategory.isBlank())
                ? b.and(
                        b.eq(TENANT_PK_FIELD, String.valueOf(collegePkId)),
                        b.eq("category", optionalCategory.trim().toUpperCase())
                ).build()
                : b.eq(TENANT_PK_FIELD, String.valueOf(collegePkId)).build();
        SearchRequest request = SearchRequest.builder()
                .query(query)
                .topK(topK)
                .similarityThreshold(similarityThreshold)
                .filterExpression(filterExpr)
                .build();
        return vectorStore.similaritySearch(request);
    }

    public void deleteByDocument(Long collegePkId, String documentId, List<String> chunkIds) {
        requireCollegePkId(collegePkId);
        if (chunkIds != null && !chunkIds.isEmpty()) {
            vectorStore.delete(chunkIds);
            return;
        }
        if (documentId != null && !documentId.isBlank()) {
            FilterExpressionBuilder b = new FilterExpressionBuilder();
            vectorStore.delete(b.and(
                    b.eq(TENANT_PK_FIELD, String.valueOf(collegePkId)),
                    b.eq("document_id", documentId)
            ).build());
        }
    }

    public String buildTenantFilterExpression(Long collegePkId) {
        requireCollegePkId(collegePkId);
        return TENANT_PK_FIELD + " == '" + collegePkId + "'";
    }

    public String buildFilterExpression(Long collegePkId, String optionalCategory) {
        String tenantExpr = buildTenantFilterExpression(collegePkId);
        if (optionalCategory != null && !optionalCategory.isBlank()) {
            return tenantExpr + " && category == '" + optionalCategory.trim().toUpperCase() + "'";
        }
        return tenantExpr;
    }

    public VectorStore getVectorStore() {
        return vectorStore;
    }

    private void requireCollegePkId(Long collegePkId) {
        if (collegePkId == null || collegePkId <= 0) {
            throw new IllegalStateException("Tenant college_pk_id is mandatory for vector operations");
        }
    }
}
