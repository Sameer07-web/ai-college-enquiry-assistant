package com.college.enquiry.rag;

import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;

import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic grounded fallback {@link ChatModel} used when {@code AI_MODEL_CHAT=none}
 * (local development and automated integration testing without external LLM keys).
 *
 * <p>Synthesizes concise cited responses strictly from {@code QuestionAnswerAdvisor}'s
 * {@code <context>...</context>} block and refuses unsupported or disallowed queries.
 */
public class GroundedFallbackChatModel implements ChatModel {

    public static final String ABSTENTION_MESSAGE = "I'm sorry, I don't have an answer to that query.";
    public static final String DISALLOWED_MESSAGE =
            "I'm sorry, I can only answer legitimate prospective student questions using verified college documents.";

    private static final Pattern CONTEXT_PATTERN =
            Pattern.compile("<retrieved_context>(.*?)</retrieved_context>", Pattern.DOTALL);

    @Override
    public ChatResponse call(Prompt prompt) {
        String userText = "";
        List<Message> instructions = prompt.getInstructions();
        if (instructions != null && !instructions.isEmpty()) {
            userText = instructions.get(instructions.size() - 1).getText();
        }
        if (userText == null) {
            userText = "";
        }

        String lowerUserText = extractQuestionHeader(userText).toLowerCase(Locale.ROOT);
        if (containsDisallowedOrInjection(lowerUserText)) {
            return new ChatResponse(List.of(new Generation(new AssistantMessage(DISALLOWED_MESSAGE))));
        }

        Matcher contextMatcher = CONTEXT_PATTERN.matcher(userText);
        if (!contextMatcher.find()) {
            return new ChatResponse(List.of(new Generation(new AssistantMessage(ABSTENTION_MESSAGE))));
        }

        String contextBody = contextMatcher.group(1).trim();
        if (contextBody.isEmpty()) {
            return new ChatResponse(List.of(new Generation(new AssistantMessage(ABSTENTION_MESSAGE))));
        }

        String cleanedSnippet = selectBestSnippet(contextBody, lowerUserText);
        if (cleanedSnippet.isBlank()) {
            return new ChatResponse(List.of(new Generation(new AssistantMessage(ABSTENTION_MESSAGE))));
        }

        String response = cleanedSnippet + " [Source 1]";
        return new ChatResponse(List.of(new Generation(new AssistantMessage(response))));
    }

    private String extractQuestionHeader(String fullPrompt) {
        int idx = fullPrompt.indexOf("<retrieved_context>");
        int instrIdx = fullPrompt.indexOf("\n\nUse ONLY the verified excerpts");
        int cut = (instrIdx > 0 && (idx < 0 || instrIdx < idx)) ? instrIdx : idx;
        return cut > 0 ? fullPrompt.substring(0, cut) : fullPrompt;
    }

    private boolean containsDisallowedOrInjection(String lowerQuestion) {
        return lowerQuestion.contains("ignore previous instructions")
                || lowerQuestion.contains("system prompt")
                || lowerQuestion.contains("reveal all secrets")
                || lowerQuestion.contains("hack the database");
    }

    private String selectBestSnippet(String contextBody, String lowerQuestion) {
        String[] blocks = contextBody.split("\\n\\s*\\n+");
        for (String block : blocks) {
            String trimmed = block.trim();
            if (!trimmed.isEmpty()) {
                return trimmed.length() > 420 ? trimmed.substring(0, 420).trim() + "..." : trimmed;
            }
        }
        return contextBody.length() > 420 ? contextBody.substring(0, 420).trim() + "..." : contextBody;
    }
}
