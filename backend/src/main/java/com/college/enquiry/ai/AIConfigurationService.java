package com.college.enquiry.ai;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Locale;

/**
 * Central backend-only AI provider configuration service.
 * Never exposes API keys to clients or logs.
 */
@Service
public class AIConfigurationService {

    private final Environment environment;

    public AIConfigurationService(Environment environment) {
        this.environment = environment;
    }

    public AIProvider.ProviderType getActiveProvider() {
        String raw = environment.getProperty("app.ai.provider", "GROUNDED_FALLBACK")
                .trim()
                .toUpperCase(Locale.ROOT);
        return switch (raw) {
            case "OPENAI" -> AIProvider.ProviderType.OPENAI;
            case "GEMINI" -> AIProvider.ProviderType.GEMINI;
            default -> AIProvider.ProviderType.GROUNDED_FALLBACK;
        };
    }

    public String getOpenAiApiKey() {
        return environment.getProperty("OPENAI_API_KEY", "").trim();
    }

    public String getOpenAiModel() {
        return environment.getProperty("app.ai.openai.model", "gpt-4o-mini").trim();
    }

    public String getOpenAiBaseUrl() {
        return environment.getProperty("app.ai.openai.base-url", "https://api.openai.com").trim();
    }

    public String getGeminiApiKey() {
        return environment.getProperty("GEMINI_API_KEY", "").trim();
    }

    public String getGeminiModel() {
        return environment.getProperty("app.ai.gemini.model", "gemini-2.5-flash").trim();
    }

    public String getGeminiBaseUrl() {
        return environment.getProperty(
                "app.ai.gemini.base-url", "https://generativelanguage.googleapis.com").trim();
    }

    public Duration getRequestTimeout() {
        long ms = environment.getProperty("app.ai.timeout-ms", Long.class, 15000L);
        return Duration.ofMillis(Math.max(1000L, ms));
    }
}
