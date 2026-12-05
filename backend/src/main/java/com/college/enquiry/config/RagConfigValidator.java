package com.college.enquiry.config;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Validates required AI / Qdrant configuration when strict RAG validation is enabled
 * (production defaults with external AI/Qdrant providers).
 */
@Component
public class RagConfigValidator implements InitializingBean {

    private final Environment environment;
    private final AppProperties appProperties;

    public RagConfigValidator(Environment environment, AppProperties appProperties) {
        this.environment = environment;
        this.appProperties = appProperties;
    }

    @Override
    public void afterPropertiesSet() {
        if (!appProperties.getRag().isStrictConfigValidation()) {
            return;
        }

        List<String> missing = new ArrayList<>();
        String vectorType = environment.getProperty("spring.ai.vectorstore.type", "qdrant");
        if ("qdrant".equalsIgnoreCase(vectorType)) {
            String host = environment.getProperty("spring.ai.vectorstore.qdrant.host", "");
            if (host.isBlank()) {
                missing.add("QDRANT_HOST");
            }
        }

        if ("openai".equalsIgnoreCase(appProperties.getRag().getProvider())) {
            String apiKey = environment.getProperty("spring.ai.openai.api-key", "");
            if (apiKey.isBlank() || "disabled".equalsIgnoreCase(apiKey.trim())) {
                missing.add("AI_API_KEY");
            }
        }

        String mfaKey = appProperties.getSecurity().getMfaEncryptionKey();
        if (mfaKey == null || mfaKey.trim().length() < 16) {
            missing.add("MFA_ENCRYPTION_KEY");
        }

        if (!missing.isEmpty()) {
            throw new IllegalStateException(
                    "Missing required RAG / Qdrant configuration: " + String.join(", ", missing)
                            + ". Configure QDRANT_HOST / AI_API_KEY or activate local/test profile.");
        }
    }
}
