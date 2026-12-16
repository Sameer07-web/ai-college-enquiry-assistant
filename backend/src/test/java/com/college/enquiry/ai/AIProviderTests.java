package com.college.enquiry.ai;

import com.college.enquiry.rag.GroundedFallbackChatModel;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.net.SocketTimeoutException;
import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AIProviderTests {

    @Test
    void openAiProviderGeneratesResponseAndHandlesErrors() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("OPENAI_API_KEY", "test-openai-key")
                .withProperty("app.ai.openai.model", "gpt-4o-mini");
        AIConfigurationService config = new AIConfigurationService(env);

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenAIProvider provider = new OpenAIProvider(config, builder);

        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer test-openai-key"))
                .andRespond(withSuccess(
                        "{\"choices\":[{\"message\":{\"content\":\"Grounded OpenAI answer\"}}]}",
                        MediaType.APPLICATION_JSON));

        AIProvider.Response res = provider.generate(new AIProvider.Request(
                "System prompt", "What is the fee?", List.of(), null, null));
        assertThat(res.provider()).isEqualTo(AIProvider.ProviderType.OPENAI);
        assertThat(res.model()).isEqualTo("gpt-4o-mini");
        assertThat(res.content()).isEqualTo("Grounded OpenAI answer");
        server.verify();

        // 401 Invalid API key
        server.reset();
        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> provider.generate(new AIProvider.Request(
                null, "Hello", List.of(), null, null)))
                .isInstanceOf(AIProvider.AIProviderException.class)
                .extracting(ex -> ((AIProvider.AIProviderException) ex).getErrorKind())
                .isEqualTo(AIProvider.ErrorKind.INVALID_API_KEY);

        // 429 Rate limit
        server.reset();
        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        assertThatThrownBy(() -> provider.generate(new AIProvider.Request(
                null, "Hello", List.of(), null, null)))
                .isInstanceOf(AIProvider.AIProviderException.class)
                .extracting(ex -> ((AIProvider.AIProviderException) ex).getErrorKind())
                .isEqualTo(AIProvider.ErrorKind.RATE_LIMITED);
    }

    @Test
    void geminiProviderGeneratesResponseAndHandlesErrors() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("GEMINI_API_KEY", "test-gemini-key")
                .withProperty("app.ai.gemini.model", "gemini-2.5-flash");
        AIConfigurationService config = new AIConfigurationService(env);

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        GeminiProvider provider = new GeminiProvider(config, builder);

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "test-gemini-key"))
                .andRespond(withSuccess(
                        "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Grounded Gemini answer\"}]}}]}",
                        MediaType.APPLICATION_JSON));

        AIProvider.Response res = provider.generate(new AIProvider.Request(
                "System prompt", "What is the fee?", List.of(), null, null));
        assertThat(res.provider()).isEqualTo(AIProvider.ProviderType.GEMINI);
        assertThat(res.model()).isEqualTo("gemini-2.5-flash");
        assertThat(res.content()).isEqualTo("Grounded Gemini answer");
        server.verify();

        // Timeout
        server.reset();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(req -> {
                    throw new SocketTimeoutException("Read timed out");
                });
        assertThatThrownBy(() -> provider.generate(new AIProvider.Request(
                null, "Hello", List.of(), null, null)))
                .isInstanceOf(AIProvider.AIProviderException.class)
                .extracting(ex -> ((AIProvider.AIProviderException) ex).getErrorKind())
                .isEqualTo(AIProvider.ErrorKind.TIMEOUT);
    }

    @Test
    void missingKeysFailClosedAndFactorySelectsConfiguredProvider() {
        MockEnvironment env = new MockEnvironment().withProperty("app.ai.provider", "GROUNDED_FALLBACK");
        AIConfigurationService config = new AIConfigurationService(env);

        OpenAIProvider openAI = new OpenAIProvider(config, RestClient.builder());
        GeminiProvider gemini = new GeminiProvider(config, RestClient.builder());
        GroundedFallbackAIProvider fallback = new GroundedFallbackAIProvider(new GroundedFallbackChatModel());
        AIProviderFactory factory = new AIProviderFactory(config, List.of(openAI, gemini, fallback));

        assertThat(factory.getActiveProvider().getType()).isEqualTo(AIProvider.ProviderType.GROUNDED_FALLBACK);
        assertThat(openAI.isConfigured()).isFalse();
        assertThat(gemini.isConfigured()).isFalse();

        assertThatThrownBy(() -> openAI.generate(new AIProvider.Request(null, "Hi", List.of(), null, null)))
                .isInstanceOf(AIProvider.AIProviderException.class)
                .extracting(ex -> ((AIProvider.AIProviderException) ex).getErrorKind())
                .isEqualTo(AIProvider.ErrorKind.MISSING_API_KEY);
        assertThatThrownBy(() -> gemini.generate(new AIProvider.Request(null, "Hi", List.of(), null, null)))
                .isInstanceOf(AIProvider.AIProviderException.class)
                .extracting(ex -> ((AIProvider.AIProviderException) ex).getErrorKind())
                .isEqualTo(AIProvider.ErrorKind.MISSING_API_KEY);
    }
}
