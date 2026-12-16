package com.college.enquiry.ai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.net.SocketTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class GeminiProvider implements AIProvider {

    private static final Logger log = LoggerFactory.getLogger(GeminiProvider.class);

    private final AIConfigurationService config;
    private final RestClient.Builder restClientBuilder;

    public GeminiProvider(AIConfigurationService config, RestClient.Builder restClientBuilder) {
        this.config = config;
        this.restClientBuilder = restClientBuilder;
    }

    @Override
    public ProviderType getType() {
        return ProviderType.GEMINI;
    }

    @Override
    public boolean isConfigured() {
        return !config.getGeminiApiKey().isBlank();
    }

    @Override
    @SuppressWarnings("unchecked")
    public Response generate(Request request) {
        String apiKey = config.getGeminiApiKey();
        if (apiKey.isBlank()) {
            throw new AIProviderException(
                    ProviderType.GEMINI, ErrorKind.MISSING_API_KEY, "GEMINI_API_KEY is not configured");
        }
        String model = (request.modelOverride() != null && !request.modelOverride().isBlank())
                ? request.modelOverride().trim()
                : config.getGeminiModel();
        Duration timeout = request.timeoutOverride() != null
                ? request.timeoutOverride()
                : config.getRequestTimeout();

        List<Map<String, Object>> contents = new ArrayList<>();
        if (request.conversationContext() != null) {
            for (ChatTurn turn : request.conversationContext()) {
                if (turn != null && turn.content() != null && !turn.content().isBlank()) {
                    String role = "assistant".equalsIgnoreCase(turn.role()) ? "model" : "user";
                    contents.add(Map.of("role", role, "parts", List.of(Map.of("text", turn.content()))));
                }
            }
        }
        contents.add(Map.of("role", "user", "parts", List.of(Map.of("text", request.userPrompt()))));

        Map<String, Object> payload = new LinkedHashMap<>();
        if (request.systemPrompt() != null && !request.systemPrompt().isBlank()) {
            payload.put("systemInstruction", Map.of("parts", List.of(Map.of("text", request.systemPrompt()))));
        }
        payload.put("contents", contents);

        RestClient.Builder effectiveBuilder = restClientBuilder.baseUrl(config.getGeminiBaseUrl());
        if (request.timeoutOverride() != null) {
            SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
            rf.setConnectTimeout((int) timeout.toMillis());
            rf.setReadTimeout((int) timeout.toMillis());
            effectiveBuilder = effectiveBuilder.requestFactory(rf);
        }
        RestClient client = effectiveBuilder.build();

        long startNanos = System.nanoTime();
        try {
            Map<String, Object> body = client.post()
                    .uri("/v1beta/models/{model}:generateContent", model)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", apiKey)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            long latencyMs = (System.nanoTime() - startNanos) / 1_000_000L;
            String content = extractContent(body);
            log.info("AI provider=GEMINI model={} latencyMs={}", model, latencyMs);
            return new Response(content, ProviderType.GEMINI, model, latencyMs);
        } catch (HttpClientErrorException.Unauthorized | HttpClientErrorException.Forbidden ex) {
            throw new AIProviderException(
                    ProviderType.GEMINI, ErrorKind.INVALID_API_KEY, "Gemini API key was rejected", ex);
        } catch (HttpClientErrorException.TooManyRequests ex) {
            throw new AIProviderException(
                    ProviderType.GEMINI, ErrorKind.RATE_LIMITED, "Gemini rate limit exceeded", ex);
        } catch (HttpClientErrorException | HttpServerErrorException ex) {
            throw new AIProviderException(
                    ProviderType.GEMINI, ErrorKind.PROVIDER_ERROR, "Gemini request failed: HTTP " + ex.getStatusCode(), ex);
        } catch (ResourceAccessException ex) {
            ErrorKind kind = ex.getCause() instanceof SocketTimeoutException ? ErrorKind.TIMEOUT : ErrorKind.PROVIDER_ERROR;
            throw new AIProviderException(ProviderType.GEMINI, kind, "Gemini request timed out or failed", ex);
        }
    }

    private static String extractContent(Map<String, Object> body) {
        if (body == null || !(body.get("candidates") instanceof List<?> candidates) || candidates.isEmpty()) {
            throw new AIProviderException(ProviderType.GEMINI, ErrorKind.PROVIDER_ERROR, "Gemini returned empty candidates");
        }
        Object first = candidates.get(0);
        if (first instanceof Map<?, ?> candMap
                && candMap.get("content") instanceof Map<?, ?> contentMap
                && contentMap.get("parts") instanceof List<?> parts
                && !parts.isEmpty()
                && parts.get(0) instanceof Map<?, ?> partMap
                && partMap.get("text") instanceof String text
                && !text.isBlank()) {
            return text;
        }
        throw new AIProviderException(ProviderType.GEMINI, ErrorKind.PROVIDER_ERROR, "Gemini response text missing");
    }
}
