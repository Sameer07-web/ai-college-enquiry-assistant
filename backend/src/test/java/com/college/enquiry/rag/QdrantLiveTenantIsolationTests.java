package com.college.enquiry.rag;

import io.qdrant.client.QdrantClient;
import io.qdrant.client.QdrantGrpcClient;
import org.junit.jupiter.api.Test;
import org.springframework.ai.vectorstore.qdrant.QdrantVectorStore;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class QdrantLiveTenantIsolationTests {

    @Test
    void shouldIsolateTenantsInLiveQdrantOverGrpcAndFailClosedOnNull() throws Exception {
        String testCollection = "college_kb_chunks_isolation_test_" + System.currentTimeMillis();
        QdrantClient qdrantClient = new QdrantClient(
                QdrantGrpcClient.newBuilder("127.0.0.1", 6334, false).build());
        try {
            QdrantVectorStore vectorStore = QdrantVectorStore.builder(qdrantClient, new LocalHashEmbeddingModel())
                    .collectionName(testCollection)
                    .initializeSchema(true)
                    .build();
            vectorStore.afterPropertiesSet();

            TenantVectorStoreService service = new TenantVectorStoreService(vectorStore);

            assertThatThrownBy(() -> service.search(null, "hostel fee", 5, 0.0))
                    .isInstanceOf(IllegalStateException.class);
            assertThatThrownBy(() -> service.buildTenantFilterExpression(null))
                    .isInstanceOf(IllegalStateException.class);

            String chunkA = UUID.randomUUID().toString();
            String chunkB = UUID.randomUUID().toString();

            service.indexChunks(1001L, List.of(new TenantVectorStoreService.IndexableChunk(
                    chunkA, 0, 1, UUID.randomUUID().toString(), "alpha-test.pdf", "FEES",
                    "Tenant Alpha hostel fee is 95000 rupees per year."
            )));
            service.indexChunks(2002L, List.of(new TenantVectorStoreService.IndexableChunk(
                    chunkB, 0, 1, UUID.randomUUID().toString(), "beta-test.pdf", "FEES",
                    "Tenant Beta hostel fee is 140000 rupees per year."
            )));

            var alphaResults = service.search(1001L, "hostel fee rupees", 5, 0.0);
            assertThat(alphaResults).hasSize(1);
            assertThat(alphaResults.get(0).getText()).contains("95000");
            assertThat(alphaResults.get(0).getMetadata().get("college_pk_id")).isEqualTo("1001");

            var betaResults = service.search(2002L, "hostel fee rupees", 5, 0.0);
            assertThat(betaResults).hasSize(1);
            assertThat(betaResults.get(0).getText()).contains("140000");
            assertThat(betaResults.get(0).getMetadata().get("college_pk_id")).isEqualTo("2002");
        } finally {
            try {
                qdrantClient.deleteCollectionAsync(testCollection).get();
            } catch (Exception ignored) {
                // Best-effort cleanup of isolated test collection
            }
            qdrantClient.close();
        }
    }
}
