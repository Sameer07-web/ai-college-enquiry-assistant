package com.college.enquiry.ai;

import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** Selects the active AIProvider from backend configuration. */
@Component
public class AIProviderFactory {

    private final AIConfigurationService config;
    private final Map<AIProvider.ProviderType, AIProvider> providers = new EnumMap<>(AIProvider.ProviderType.class);

    public AIProviderFactory(AIConfigurationService config, List<AIProvider> providerList) {
        this.config = config;
        for (AIProvider provider : providerList) {
            providers.put(provider.getType(), provider);
        }
    }

    public AIProvider getActiveProvider() {
        return getProvider(config.getActiveProvider());
    }

    public AIProvider getProvider(AIProvider.ProviderType type) {
        AIProvider provider = providers.get(type);
        if (provider == null) {
            throw new IllegalStateException("No AIProvider registered for type: " + type);
        }
        return provider;
    }
}
