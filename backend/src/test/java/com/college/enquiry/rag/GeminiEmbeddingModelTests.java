package com.college.enquiry.rag;

import com.college.enquiry.ai.AIConfigurationService;
import org.junit.jupiter.api.Test;
import org.springframework.ai.embedding.EmbeddingResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GeminiEmbeddingModelTests {

    private static final String EMBED_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent";

    @Test
    void embedsBatchAndValidatesDimensions() {
        MockEnvironment env = new MockEnvironment().withProperty("GEMINI_API_KEY", "test-key-only");
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo(EMBED_URL))
                .andExpect(header("x-goog-api-key", "test-key-only"))
                .andRespond(withSuccess("{\"embedding\":{\"values\":[0.1,0.2,0.3]}}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(EMBED_URL))
                .andExpect(header("x-goog-api-key", "test-key-only"))
                .andRespond(withSuccess("{\"embedding\":{\"values\":[0.4,0.5,0.6]}}", MediaType.APPLICATION_JSON));

        GeminiEmbeddingModel model = new GeminiEmbeddingModel(
                new AIConfigurationService(env), builder, "gemini-embedding-001", 3);
        EmbeddingResponse response = model.embedForResponse(List.of("first", "second"));

        assertThat(response.getResults()).hasSize(2);
        assertThat(response.getResults().get(0).getOutput()).containsExactly(0.1f, 0.2f, 0.3f);
        assertThat(response.getResults().get(1).getOutput()).containsExactly(0.4f, 0.5f, 0.6f);
        server.verify();
    }

    @Test
    void rejectsMissingApiKeyWithoutCallingRemote() {
        GeminiEmbeddingModel model = new GeminiEmbeddingModel(
                new AIConfigurationService(new MockEnvironment()), RestClient.builder(), "gemini-embedding-001", 384);

        assertThatThrownBy(() -> model.embedForResponse(List.of("hello")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("GEMINI_API_KEY is not configured");
    }

    @Test
    void rejectsDimensionMismatch() {
        MockEnvironment env = new MockEnvironment().withProperty("GEMINI_API_KEY", "test-key-only");
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo(EMBED_URL))
                .andRespond(withSuccess("{\"embedding\":{\"values\":[0.1,0.2]}}", MediaType.APPLICATION_JSON));

        GeminiEmbeddingModel model = new GeminiEmbeddingModel(
                new AIConfigurationService(env), builder, "gemini-embedding-001", 3);

        assertThatThrownBy(() -> model.embedForResponse(List.of("hello")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("dimension mismatch");
        server.verify();
    }

    @Test
    void sanitizesHttp400And429And500Errors() {
        for (HttpStatus status : List.of(HttpStatus.BAD_REQUEST, HttpStatus.TOO_MANY_REQUESTS, HttpStatus.INTERNAL_SERVER_ERROR)) {
            MockEnvironment env = new MockEnvironment().withProperty("GEMINI_API_KEY", "test-key-only");
            RestClient.Builder builder = RestClient.builder();
            MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
            server.expect(requestTo(EMBED_URL)).andRespond(withStatus(status));

            GeminiEmbeddingModel model = new GeminiEmbeddingModel(
                    new AIConfigurationService(env), builder, "gemini-embedding-001", 3);

            assertThatThrownBy(() -> model.embedForResponse(List.of("hello")))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("HTTP " + status.value());
            server.verify();
        }
    }
}
