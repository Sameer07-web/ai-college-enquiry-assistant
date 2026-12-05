package com.college.enquiry.rag;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Configures Spring AI {@link EmbeddingModel}, {@link VectorStore}, {@link ChatModel},
 * and {@link ChatClient} beans, providing safe local/test implementations whenever
 * external OpenAI or Qdrant auto-configuration is disabled.
 */
@Configuration
public class RagConfiguration {

    @Bean
    @ConditionalOnMissingBean(EmbeddingModel.class)
    public EmbeddingModel localFallbackEmbeddingModel() {
        return new LocalHashEmbeddingModel();
    }

    @Bean
    @ConditionalOnMissingBean(VectorStore.class)
    public VectorStore localFallbackVectorStore(EmbeddingModel embeddingModel) {
        return new InMemoryTenantVectorStore(embeddingModel);
    }

    @Bean
    @ConditionalOnMissingBean(ChatModel.class)
    public ChatModel localFallbackChatModel() {
        return new GroundedFallbackChatModel();
    }

    @Bean
    @ConditionalOnMissingBean(ChatClient.Builder.class)
    public ChatClient.Builder chatClientBuilder(ChatModel chatModel) {
        return ChatClient.builder(chatModel);
    }
}
