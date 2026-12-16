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
import java.util.List;
import java.util.Map;

@Component
public class OpenAIProvider implements AIProvider {

    private static final Logger log = LoggerFactory.getLogger(OpenAIProvider.class);

    private final AIConfigurationService config;
    private final RestClient.Builder restClientBuilder;

    public OpenAIProvider(AIConfigurationService config, RestClient.Builder restClientBuilder) {
        this.config = config;
        this.restClientBuilder = restClientBuilder;
    }

    @Override
    public ProviderType getType() {
        return ProviderType.OPENAI;
    }

    @Override
    public boolean isConfigured() {
        return !config.getOpenAiApiKey().isBlank();
    }

    @Override
    @SuppressWarnings("unchecked")
    public Response generate(Request request) {
        String apiKey = config.getOpenAiApiKey();
        if (apiKey.isBlank()) {
            throw new AIProviderException(
                    ProviderType.OPENAI, ErrorKind.MISSING_API_KEY, "OPENAI_API_KEY is not configured");
        }
        String model = (request.modelOverride() != null && !request.modelOverride().isBlank())
                ? request.modelOverride().trim()
                : config.getOpenAiModel();
        Duration timeout = request.timeoutOverride() != null
                ? request.timeoutOverride()
                : config.getRequestTimeout();

        List<Map<String, String>> messages = new ArrayList<>();
        if (request.systemPrompt() != null && !request.systemPrompt().isBlank()) {
            messages.add(Map.of("role", "system", "content", request.systemPrompt()));
        }
        if (request.conversationContext() != null) {
            for (ChatTurn turn : request.conversationContext()) {
                if (turn != null && turn.content() != null && !turn.content().isBlank()) {
                    messages.add(Map.of("role", turn.role(), "content", turn.content()));
                }
            }
        }
        messages.add(Map.of("role", "user", "content", request.userPrompt()));

        RestClient.Builder effectiveBuilder = restClientBuilder.baseUrl(config.getOpenAiBaseUrl());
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
                    .uri("/v1/chat/completions")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + apiKey)
                    .body(Map.of("model", model, "messages", messages))
                    .retrieve()
                    .body(Map.class);

            long latencyMs = (System.nanoTime() - startNanos) / 1_000_000L;
            String content = extractContent(body);
            log.info("AI provider=OPENAI model={} latencyMs={}", model, latencyMs);
            return new Response(content, ProviderType.OPENAI, model, latencyMs);
        } catch (HttpClientErrorException.Unauthorized ex) {
            throw new AIProviderException(
                    ProviderType.OPENAI, ErrorKind.INVALID_API_KEY, "OpenAI API key was rejected", ex);
        } catch (HttpClientErrorException.TooManyRequests ex) {
            throw new AIProviderException(
                    ProviderType.OPENAI, ErrorKind.RATE_LIMITED, "OpenAI rate limit exceeded", ex);
        } catch (HttpClientErrorException | HttpServerErrorException ex) {
            throw new AIProviderException(
                    ProviderType.OPENAI, ErrorKind.PROVIDER_ERROR, "OpenAI request failed: HTTP " + ex.getStatusCode(), ex);
        } catch (ResourceAccessException ex) {
            ErrorKind kind = ex.getCause() instanceof SocketTimeoutException ? ErrorKind.TIMEOUT : ErrorKind.PROVIDER_ERROR;
            throw new AIProviderException(ProviderType.OPENAI, kind, "OpenAI request timed out or failed", ex);
        }
    }

    @SuppressWarnings("unchecked")
    private static String extractContent(Map<String, Object> body) {
        if (body == null || !(body.get("choices") instanceof List<?> choices) || choices.isEmpty()) {
            throw new AIProviderException(ProviderType.OPENAI, ErrorKind.PROVIDER_ERROR, "OpenAI returned empty choices");
        }
        Object first = choices.get(0);
        if (first instanceof Map<?, ?> choiceMap && choiceMap.get("message") instanceof Map<?, ?> msgMap) {
            Object content = msgMap.get("content");
            if (content instanceof String text && !text.isBlank()) {
                return text;
            }
        }
        throw new AIProviderException(ProviderType.OPENAI, ErrorKind.PROVIDER_ERROR, "OpenAI response content missing");
    }
}
