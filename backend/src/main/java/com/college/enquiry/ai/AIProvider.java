package com.college.enquiry.ai;

import java.time.Duration;
import java.util.List;

/** Provider-independent AI abstraction supporting OpenAI, Gemini, and Grounded Fallback. */
public interface AIProvider {

    enum ProviderType {
        OPENAI,
        GEMINI,
        GROUNDED_FALLBACK
    }

    enum ErrorKind {
        MISSING_API_KEY,
        INVALID_API_KEY,
        RATE_LIMITED,
        TIMEOUT,
        PROVIDER_ERROR
    }

    record ChatTurn(String role, String content) {}

    record Request(
            String systemPrompt,
            String userPrompt,
            List<ChatTurn> conversationContext,
            String modelOverride,
            Duration timeoutOverride
    ) {}

    record Response(
            String content,
            ProviderType provider,
            String model,
            long latencyMs
    ) {}

    class AIProviderException extends RuntimeException {
        private final ProviderType provider;
        private final ErrorKind errorKind;

        public AIProviderException(ProviderType provider, ErrorKind errorKind, String message) {
            super(message);
            this.provider = provider;
            this.errorKind = errorKind;
        }

        public AIProviderException(ProviderType provider, ErrorKind errorKind, String message, Throwable cause) {
            super(message, cause);
            this.provider = provider;
            this.errorKind = errorKind;
        }

        public ProviderType getProvider() {
            return provider;
        }

        public ErrorKind getErrorKind() {
            return errorKind;
        }
    }

    ProviderType getType();

    boolean isConfigured();

    Response generate(Request request);
}
