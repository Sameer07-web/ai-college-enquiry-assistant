package com.college.enquiry.rag;

import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.Filter;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Thread-safe Spring AI {@link VectorStore} implementation with cosine similarity scoring
 * and strict metadata {@link Filter.Expression} evaluation for local/test execution.
 */
public class InMemoryTenantVectorStore implements VectorStore {

    private record StoredEntry(Document document, float[] vector) {
    }

    private final EmbeddingModel embeddingModel;
    private final Map<String, StoredEntry> store = new ConcurrentHashMap<>();

    public InMemoryTenantVectorStore(EmbeddingModel embeddingModel) {
        this.embeddingModel = embeddingModel;
    }

    @Override
    public void add(List<Document> documents) {
        if (documents == null || documents.isEmpty()) {
            return;
        }
        for (Document doc : documents) {
            float[] vector = embeddingModel.embed(doc);
            store.put(doc.getId(), new StoredEntry(doc, vector));
        }
    }

    @Override
    public void delete(List<String> idList) {
        if (idList == null) {
            return;
        }
        for (String id : idList) {
            store.remove(id);
        }
    }

    @Override
    public void delete(Filter.Expression filterExpression) {
        if (filterExpression == null) {
            throw new IllegalStateException("Refusing unfiltered delete on tenant vector store");
        }
        List<String> toRemove = new ArrayList<>();
        for (StoredEntry entry : store.values()) {
            if (matchesExpression(entry.document().getMetadata(), filterExpression)) {
                toRemove.add(entry.document().getId());
            }
        }
        delete(toRemove);
    }

    @Override
    public List<Document> similaritySearch(SearchRequest request) {
        float[] queryVector = embeddingModel.embed(request.getQuery());
        Filter.Expression filter = request.getFilterExpression();
        double threshold = request.getSimilarityThreshold();
        int topK = request.getTopK();

        List<Document> scored = new ArrayList<>();
        for (StoredEntry entry : store.values()) {
            if (filter != null && !matchesExpression(entry.document().getMetadata(), filter)) {
                continue;
            }
            double score = cosineSimilarity(queryVector, entry.vector());
            if (score >= threshold) {
                Document matched = Document.builder()
                        .id(entry.document().getId())
                        .text(entry.document().getText())
                        .metadata(entry.document().getMetadata())
                        .score(score)
                        .build();
                scored.add(matched);
            }
        }

        scored.sort(Comparator.comparingDouble((Document d) -> d.getScore() != null ? d.getScore() : 0.0).reversed());
        if (scored.size() > topK) {
            return List.copyOf(scored.subList(0, topK));
        }
        return List.copyOf(scored);
    }

    public void clearAll() {
        store.clear();
    }

    public int countEntries() {
        return store.size();
    }

    private double cosineSimilarity(float[] a, float[] b) {
        if (a == null || b == null || a.length != b.length) {
            return 0.0;
        }
        double dot = 0.0;
        double normA = 0.0;
        double normB = 0.0;
        for (int i = 0; i < a.length; i++) {
            dot += (double) a[i] * b[i];
            normA += (double) a[i] * a[i];
            normB += (double) b[i] * b[i];
        }
        if (normA == 0.0 || normB == 0.0) {
            return 0.0;
        }
        return dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    private boolean matchesExpression(Map<String, Object> metadata, Filter.Expression expr) {
        if (expr == null) {
            return true;
        }
        return switch (expr.type()) {
            case AND -> matchesOperand(metadata, expr.left()) && matchesOperand(metadata, expr.right());
            case OR -> matchesOperand(metadata, expr.left()) || matchesOperand(metadata, expr.right());
            case NOT -> !matchesOperand(metadata, expr.left());
            case EQ -> compareMetadata(metadata, expr.left(), expr.right()) == 0;
            case NE -> compareMetadata(metadata, expr.left(), expr.right()) != 0;
            case IN -> inCollection(metadata, expr.left(), expr.right(), true);
            case NIN -> inCollection(metadata, expr.left(), expr.right(), false);
            default -> false;
        };
    }

    private boolean matchesOperand(Map<String, Object> metadata, Filter.Operand operand) {
        if (operand instanceof Filter.Expression nested) {
            return matchesExpression(metadata, nested);
        }
        if (operand instanceof Filter.Group group) {
            return matchesExpression(metadata, group.content());
        }
        return false;
    }

    private int compareMetadata(Map<String, Object> metadata, Filter.Operand left, Filter.Operand right) {
        if (left instanceof Filter.Key key && right instanceof Filter.Value value) {
            Object actual = metadata.get(key.key());
            Object expected = value.value();
            if (actual instanceof Number aNum && expected instanceof Number eNum) {
                return Long.compare(aNum.longValue(), eNum.longValue());
            }
            if (actual != null && expected != null && Objects.equals(actual.toString(), expected.toString())) {
                return 0;
            }
            return Objects.equals(actual, expected) ? 0 : -1;
        }
        return -1;
    }

    private boolean inCollection(
            Map<String, Object> metadata,
            Filter.Operand left,
            Filter.Operand right,
            boolean expectPresent) {
        if (left instanceof Filter.Key key && right instanceof Filter.Value value && value.value() instanceof Collection<?> col) {
            Object actual = metadata.get(key.key());
            boolean found = col.stream().anyMatch(item -> Objects.equals(String.valueOf(item), String.valueOf(actual)));
            return expectPresent == found;
        }
        return false;
    }
}
