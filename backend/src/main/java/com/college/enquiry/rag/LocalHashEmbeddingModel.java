package com.college.enquiry.rag;

import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.Embedding;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.embedding.EmbeddingRequest;
import org.springframework.ai.embedding.EmbeddingResponse;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Deterministic 384-dimensional local hashed embedding model used when external AI provider
 * credentials are not configured (local dev, automated tests, offline Qdrant verification).
 */
public class LocalHashEmbeddingModel implements EmbeddingModel {

    public static final int DIMENSIONS = 384;

    private static final Set<String> STOP_WORDS = Set.of(
            "the", "and", "for", "are", "was", "were", "with", "that", "this", "from",
            "what", "when", "where", "which", "who", "how", "why", "can", "you", "your",
            "about", "does", "have", "has", "will", "into", "their", "there", "here"
    );

    @Override
    public EmbeddingResponse call(EmbeddingRequest request) {
        List<String> inputs = request.getInstructions();
        List<Embedding> embeddings = new ArrayList<>(inputs.size());
        for (int i = 0; i < inputs.size(); i++) {
            embeddings.add(new Embedding(computeVector(inputs.get(i)), i));
        }
        return new EmbeddingResponse(embeddings);
    }

    @Override
    public float[] embed(Document document) {
        String text = document != null && document.getText() != null ? document.getText() : "";
        return computeVector(text);
    }

    @Override
    public int dimensions() {
        return DIMENSIONS;
    }

    public static float[] computeVector(String text) {
        float[] vector = new float[DIMENSIONS];
        if (text == null || text.isBlank()) {
            return vector;
        }
        String cleaned = text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9\\s]", " ");
        String[] tokens = cleaned.trim().split("\\s+");

        for (String token : tokens) {
            if (token.length() < 2 || STOP_WORDS.contains(token)) {
                continue;
            }
            addFeature(vector, "w:" + token, 2.0f);
            for (int i = 0; i <= token.length() - 3; i++) {
                addFeature(vector, "g:" + token.substring(i, i + 3), 0.7f);
            }
        }

        double normSq = 0.0;
        for (float v : vector) {
            normSq += (double) v * v;
        }
        double norm = Math.sqrt(normSq);
        if (norm > 0.0) {
            for (int i = 0; i < vector.length; i++) {
                vector[i] = (float) (vector[i] / norm);
            }
        }
        return vector;
    }

    private static void addFeature(float[] vector, String feature, float weight) {
        byte[] bytes = feature.getBytes(StandardCharsets.UTF_8);
        int h = 0x811c9dc5;
        for (byte b : bytes) {
            h ^= (b & 0xff);
            h *= 0x01000193;
        }
        int bucket = Math.floorMod(h, DIMENSIONS);
        float sign = ((h >>> 31) == 0) ? 1.0f : -1.0f;
        vector[bucket] += sign * weight;
    }
}
