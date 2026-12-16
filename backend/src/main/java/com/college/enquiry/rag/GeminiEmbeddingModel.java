package com.college.enquiry.rag;

import com.college.enquiry.ai.AIConfigurationService;
import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.AbstractEmbeddingModel;
import org.springframework.ai.embedding.Embedding;
import org.springframework.ai.embedding.EmbeddingRequest;
import org.springframework.ai.embedding.EmbeddingResponse;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Spring AI {@link org.springframework.ai.embedding.EmbeddingModel} backed by
 * Google Gemini's {@code embedContent} REST API via {@link RestClient}.
 */
public class GeminiEmbeddingModel extends AbstractEmbeddingModel {

    private final AIConfigurationService config;
    private final RestClient restClient;
    private final String model;
    private final int dimensions;

    public GeminiEmbeddingModel(
            AIConfigurationService config,
            RestClient.Builder restClientBuilder,
            String model,
            int dimensions) {
        this.config = config;
        this.model = model;
        this.dimensions = dimensions;
        this.restClient = restClientBuilder
                .baseUrl(config.getGeminiBaseUrl())
                .build();
    }

    @Override
    public int dimensions() {
        return dimensions;
    }

    @Override
    public EmbeddingResponse call(EmbeddingRequest request) {
        String apiKey = config.getGeminiApiKey();
        if (apiKey.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured for Gemini embeddings");
        }
        List<String> inputs = request.getInstructions();
        List<Embedding> embeddings = new ArrayList<>(inputs.size());
        for (int i = 0; i < inputs.size(); i++) {
            float[] vector = embedSingle(apiKey, inputs.get(i));
            embeddings.add(new Embedding(vector, i));
        }
        return new EmbeddingResponse(embeddings);
    }

    @Override
    public float[] embed(Document document) {
        String apiKey = config.getGeminiApiKey();
        if (apiKey.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured for Gemini embeddings");
        }
        return embedSingle(apiKey, document.getText());
    }

    @SuppressWarnings("unchecked")
    private float[] embedSingle(String apiKey, String text) {
        Map<String, Object> payload = Map.of(
                "model", "models/" + model,
                "content", Map.of("parts", List.of(Map.of("text", text == null ? "" : text))),
                "outputDimensionality", dimensions
        );
        Map<String, Object> body;
        try {
            body = restClient.post()
                    .uri("/v1beta/models/{model}:embedContent", model)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", apiKey)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);
        } catch (org.springframework.web.client.RestClientResponseException ex) {
            throw new IllegalStateException(
                    "Gemini embedding request failed with HTTP " + ex.getStatusCode().value(), ex);
        } catch (org.springframework.web.client.ResourceAccessException ex) {
            throw new IllegalStateException("Gemini embedding request timed out or failed to connect", ex);
        }
        if (body == null || !(body.get("embedding") instanceof Map<?, ?> embMap)) {
            throw new IllegalStateException("Gemini embedding response missing 'embedding' object");
        }
        Object valuesObj = embMap.get("values");
        if (!(valuesObj instanceof List<?> rawList) || rawList.size() != dimensions) {
            int actual = (valuesObj instanceof List<?> l) ? l.size() : -1;
            throw new IllegalStateException(
                    "Gemini embedding dimension mismatch: expected " + dimensions + ", got " + actual);
        }
        float[] vector = new float[dimensions];
        for (int i = 0; i < dimensions; i++) {
            float val = ((Number) rawList.get(i)).floatValue();
            if (!Float.isFinite(val)) {
                throw new IllegalStateException("Gemini embedding returned non-finite vector value at index " + i);
            }
            vector[i] = val;
        }
        return vector;
    }
}
