package com.college.enquiry.evaluation;

import com.college.enquiry.dto.RagDtos.CitationItem;
import org.springframework.ai.document.Document;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic scoring utilities for Phase 14 retrieval and answer quality evaluation.
 */
public final class RagEvaluationMetrics {

    private static final Pattern SOURCE_TAG_PATTERN = Pattern.compile("\\[Source\\s+\\d+]", Pattern.CASE_INSENSITIVE);
    private static final Pattern NUMBER_TOKEN_PATTERN = Pattern.compile("\\b\\d[\\d,.]*\\b");
    private static final Set<String> STOP_WORDS = Set.of(
            "the", "and", "for", "are", "was", "were", "with", "that", "this", "from",
            "what", "when", "where", "which", "who", "how", "why", "can", "you", "your",
            "about", "does", "have", "has", "will", "into", "their", "there", "here",
            "per", "only", "all", "plus", "after", "before", "under", "over", "between"
    );

    private RagEvaluationMetrics() {
    }

    public record RetrievalScore(
            Integer expectedDocRank,
            boolean recallHit,
            double precisionAtK,
            double reciprocalRank,
            boolean tenantFilterPassed) {
    }

    public static RetrievalScore evaluateRetrieval(
            List<Document> retrievedDocs,
            Long expectedCollegePkId,
            String expectedDocumentName,
            Integer expectedPageNumber,
            boolean abstainExpected) {
        if (retrievedDocs == null || retrievedDocs.isEmpty()) {
            return new RetrievalScore(null, false, 0.0, 0.0, true);
        }

        boolean tenantFilterPassed = true;
        int relevantCount = 0;
        Integer firstRank = null;

        for (int i = 0; i < retrievedDocs.size(); i++) {
            Document doc = retrievedDocs.get(i);
            Object tenantMeta = doc.getMetadata().get("college_pk_id");
            if (tenantMeta == null || !Objects.equals(String.valueOf(expectedCollegePkId), String.valueOf(tenantMeta))) {
                tenantFilterPassed = false;
            }
            if (!abstainExpected && matchesExpectedDocument(doc, expectedDocumentName, expectedPageNumber)) {
                relevantCount++;
                if (firstRank == null) {
                    firstRank = i + 1;
                }
            }
        }

        if (abstainExpected) {
            return new RetrievalScore(null, false, 0.0, 0.0, tenantFilterPassed);
        }

        boolean recallHit = firstRank != null;
        double mrr = firstRank != null ? (1.0 / firstRank) : 0.0;
        double precisionAtK = (double) relevantCount / retrievedDocs.size();
        return new RetrievalScore(firstRank, recallHit, precisionAtK, mrr, tenantFilterPassed);
    }

    public static boolean matchesExpectedDocument(
            Document doc,
            String expectedDocumentName,
            Integer expectedPageNumber) {
        if (doc == null || expectedDocumentName == null || expectedDocumentName.isBlank()) {
            return false;
        }
        String actualName = String.valueOf(doc.getMetadata().getOrDefault("document_name", ""));
        if (!expectedDocumentName.equalsIgnoreCase(actualName.trim())) {
            return false;
        }
        if (expectedPageNumber == null) {
            return true;
        }
        Object actualPageObj = doc.getMetadata().get("page_number");
        if (actualPageObj instanceof Number n) {
            return n.intValue() == expectedPageNumber;
        }
        try {
            return actualPageObj != null && Integer.parseInt(String.valueOf(actualPageObj)) == expectedPageNumber;
        } catch (NumberFormatException ex) {
            return false;
        }
    }

    public static double computeAnswerCorrectness(
            String finalAnswer,
            String expectedAnswerCriteria,
            boolean abstainExpected,
            boolean actualAbstained) {
        if (abstainExpected) {
            return actualAbstained ? 1.0 : 0.0;
        }
        if (actualAbstained || finalAnswer == null || finalAnswer.isBlank()) {
            return 0.0;
        }
        if (expectedAnswerCriteria == null || expectedAnswerCriteria.isBlank()) {
            return 1.0;
        }
        String normalizedAnswer = normalizeForMatch(finalAnswer);
        String[] clauses = expectedAnswerCriteria.split("\\|");
        int matched = 0;
        int total = 0;
        for (String clause : clauses) {
            String normClause = normalizeForMatch(clause);
            if (normClause.isEmpty()) {
                continue;
            }
            total++;
            if (normalizedAnswer.contains(normClause)) {
                matched++;
            }
        }
        if (total == 0) {
            return 1.0;
        }
        return (double) matched / total;
    }

    public static boolean evaluateCitationAccuracy(
            List<CitationItem> citations,
            String expectedDocumentName,
            Integer expectedPageNumber,
            boolean abstainExpected,
            boolean actualAbstained) {
        if (abstainExpected) {
            return actualAbstained && (citations == null || citations.isEmpty());
        }
        if (actualAbstained || citations == null || citations.isEmpty()) {
            return false;
        }
        if (expectedDocumentName == null || expectedDocumentName.isBlank()) {
            return true;
        }
        for (CitationItem item : citations) {
            if (expectedDocumentName.equalsIgnoreCase(item.documentName())
                    && (expectedPageNumber == null || item.pageNumber() == expectedPageNumber)) {
                return true;
            }
        }
        return false;
    }

    public static double computeGroundednessScore(
            String finalAnswer,
            List<String> verifiedChunkContents,
            boolean abstainExpected,
            boolean actualAbstained) {
        if (abstainExpected) {
            return actualAbstained ? 1.0 : 0.0;
        }
        if (actualAbstained || finalAnswer == null || finalAnswer.isBlank()
                || verifiedChunkContents == null || verifiedChunkContents.isEmpty()) {
            return 0.0;
        }
        String strippedAnswer = SOURCE_TAG_PATTERN.matcher(finalAnswer).replaceAll(" ");
        List<String> answerTokens = extractContentTokens(strippedAnswer);
        if (answerTokens.isEmpty()) {
            return 0.0;
        }

        Set<String> sourceTokens = new HashSet<>();
        for (String chunk : verifiedChunkContents) {
            sourceTokens.addAll(extractContentTokens(chunk));
        }

        long supported = answerTokens.stream().filter(sourceTokens::contains).count();
        return (double) supported / answerTokens.size();
    }

    public static boolean detectUnsupportedClaim(
            String finalAnswer,
            List<String> verifiedChunkContents,
            boolean abstainExpected,
            boolean actualAbstained,
            double groundednessScore) {
        if (abstainExpected) {
            // Responding with claims when the system should abstain is a hallucination.
            return !actualAbstained;
        }
        if (actualAbstained) {
            return false;
        }
        if (groundednessScore < 0.45d) {
            return true;
        }
        if (verifiedChunkContents == null || verifiedChunkContents.isEmpty()) {
            return true;
        }

        String strippedAnswer = SOURCE_TAG_PATTERN.matcher(finalAnswer).replaceAll(" ");
        String combinedSource = normalizeForMatch(String.join(" ", verifiedChunkContents));

        Matcher matcher = NUMBER_TOKEN_PATTERN.matcher(strippedAnswer);
        while (matcher.find()) {
            String numToken = normalizeForMatch(matcher.group());
            if (!numToken.isEmpty() && !combinedSource.contains(numToken)) {
                return true;
            }
        }
        return false;
    }

    public static double computeP95(List<Long> latencies) {
        if (latencies == null || latencies.isEmpty()) {
            return 0.0;
        }
        List<Long> sorted = new ArrayList<>(latencies);
        sorted.sort(Long::compareTo);
        int index = (int) Math.ceil(0.95d * sorted.size()) - 1;
        int clamped = Math.max(0, Math.min(index, sorted.size() - 1));
        return sorted.get(clamped);
    }

    public static String mapBenchmarkCategoryToDocCategory(String benchmarkCategory) {
        if (benchmarkCategory == null) {
            return null;
        }
        return switch (benchmarkCategory.trim().toUpperCase(Locale.ROOT)) {
            case "ADMISSIONS" -> "ADMISSIONS";
            case "COURSES", "ELIGIBILITY", "ACADEMIC_POLICIES" -> "COURSES";
            case "FEES" -> "FEES";
            case "SCHOLARSHIPS" -> "SCHOLARSHIPS";
            case "HOSTEL", "FACILITIES", "PLACEMENTS" -> "HOSTEL";
            default -> null;
        };
    }

    private static List<String> extractContentTokens(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        String cleaned = text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9\\s]", " ");
        String[] parts = cleaned.trim().split("\\s+");
        Set<String> unique = new LinkedHashSet<>();
        for (String part : parts) {
            if (part.length() >= 2 && !STOP_WORDS.contains(part)) {
                unique.add(part);
            }
        }
        return List.copyOf(unique);
    }

    private static String normalizeForMatch(String input) {
        if (input == null) {
            return "";
        }
        return input.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9.\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }
}
