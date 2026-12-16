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
    @org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
            name = "spring.ai.model.embedding", havingValue = "gemini")
    public EmbeddingModel geminiEmbeddingModel(
            com.college.enquiry.ai.AIConfigurationService aiConfig,
            org.springframework.web.client.RestClient.Builder restClientBuilder,
            org.springframework.core.env.Environment env) {
        String model = env.getProperty("app.ai.gemini.embedding-model", "gemini-embedding-001");
        int dims = env.getProperty("app.ai.gemini.embedding-dimensions", Integer.class, 384);
        return new GeminiEmbeddingModel(aiConfig, restClientBuilder, model, dims);
    }

    @Bean
    @ConditionalOnMissingBean(EmbeddingModel.class)
    public EmbeddingModel localFallbackEmbeddingModel() {
        return new LocalHashEmbeddingModel();
    }

    @Bean
    @org.springframework.context.annotation.Primary
    @org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
            name = "spring.ai.vectorstore.type", havingValue = "in-memory", matchIfMissing = true)
    public VectorStore localFallbackVectorStore(EmbeddingModel embeddingModel) {
        return new InMemoryTenantVectorStore(embeddingModel);
    }

    @Bean(name = "publicCatalogVectorStore")
    @org.springframework.boot.autoconfigure.condition.ConditionalOnBean(io.qdrant.client.QdrantClient.class)
    public VectorStore qdrantPublicCatalogVectorStore(
            io.qdrant.client.QdrantClient qdrantClient,
            EmbeddingModel embeddingModel
    ) {
        return org.springframework.ai.vectorstore.qdrant.QdrantVectorStore.builder(qdrantClient, embeddingModel)
                .collectionName("public_college_catalog")
                .initializeSchema(true)
                .build();
    }

    @Bean(name = "publicCatalogVectorStore")
    @ConditionalOnMissingBean(name = "publicCatalogVectorStore")
    public VectorStore publicCatalogVectorStore(EmbeddingModel embeddingModel) {
        return new InMemoryTenantVectorStore(embeddingModel);
    }

    @Bean
    @ConditionalOnMissingBean(ChatModel.class)
    public ChatModel localFallbackChatModel() {
        return new GroundedFallbackChatModel();
    }
}
