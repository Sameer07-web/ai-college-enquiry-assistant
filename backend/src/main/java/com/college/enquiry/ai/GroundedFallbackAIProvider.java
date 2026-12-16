package com.college.enquiry.ai;

import com.college.enquiry.rag.GroundedFallbackChatModel;
import org.springframework.stereotype.Component;

/** Wraps the existing local GroundedFallbackChatModel as an AIProvider. */
@Component
public class GroundedFallbackAIProvider implements AIProvider {

    private final GroundedFallbackChatModel fallbackChatModel;

    @org.springframework.beans.factory.annotation.Autowired
    public GroundedFallbackAIProvider(
            org.springframework.beans.factory.ObjectProvider<GroundedFallbackChatModel> fallbackChatModelProvider) {
        this.fallbackChatModel = fallbackChatModelProvider.getIfAvailable(GroundedFallbackChatModel::new);
    }

    public GroundedFallbackAIProvider(GroundedFallbackChatModel fallbackChatModel) {
        this.fallbackChatModel = fallbackChatModel;
    }

    @Override
    public ProviderType getType() {
        return ProviderType.GROUNDED_FALLBACK;
    }

    @Override
    public boolean isConfigured() {
        return true;
    }

    @Override
    public Response generate(Request request) {
        long startNanos = System.nanoTime();
        String prompt = request.systemPrompt() != null && !request.systemPrompt().isBlank()
                ? request.systemPrompt() + "\n\n" + request.userPrompt()
                : request.userPrompt();
        String content = fallbackChatModel.call(prompt);
        long latencyMs = (System.nanoTime() - startNanos) / 1_000_000L;
        return new Response(content, ProviderType.GROUNDED_FALLBACK, "grounded-fallback", latencyMs);
    }
}
