package com.college.enquiry.rag;

import com.college.enquiry.entity.PublicCollege;
import com.college.enquiry.entity.PublicCollegeCourse;
import com.college.enquiry.entity.PublicCollegeFee;
import com.college.enquiry.entity.PublicCollegeProfile;
import com.college.enquiry.entity.PublicCollegeSource;
import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.entity.VerificationStatus;
import com.college.enquiry.repository.PublicCollegeCourseRepository;
import com.college.enquiry.repository.PublicCollegeFeeRepository;
import com.college.enquiry.repository.PublicCollegeProfileRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import com.college.enquiry.repository.PublicCollegeSourceRepository;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Hybrid MySQL + Vector Store RAG service for ACTIVE public catalog institutions.
 * Strictly isolated from tenant-private documents ({@code TENANT_PRIVATE}).
 */
@Service
public class PublicCatalogRagService {

    public static final String SCOPE_FIELD = "scope";
    public static final String SCOPE_PUBLIC_CATALOG = "PUBLIC_CATALOG";
    public static final String SCOPE_TENANT_PRIVATE = "TENANT_PRIVATE";
    public static final String SLUG_FIELD = "publicCollegeSlug";

    private final PublicCollegeRepository publicCollegeRepository;
    private final PublicCollegeProfileRepository profileRepository;
    private final PublicCollegeCourseRepository courseRepository;
    private final PublicCollegeFeeRepository feeRepository;
    private final PublicCollegeSourceRepository sourceRepository;

    // Controlled in-memory index keyed by deterministic point ID for isolated public catalog chunks
    private final Map<String, Document> publicVectorIndex = new ConcurrentHashMap<>();
    private final VectorStore vectorStore;

    public PublicCatalogRagService(
            PublicCollegeRepository publicCollegeRepository,
            PublicCollegeProfileRepository profileRepository,
            PublicCollegeCourseRepository courseRepository,
            PublicCollegeFeeRepository feeRepository,
            PublicCollegeSourceRepository sourceRepository
    ) {
        this(publicCollegeRepository, profileRepository, courseRepository, feeRepository, sourceRepository, (VectorStore) null);
    }

    @Autowired
    public PublicCatalogRagService(
            PublicCollegeRepository publicCollegeRepository,
            PublicCollegeProfileRepository profileRepository,
            PublicCollegeCourseRepository courseRepository,
            PublicCollegeFeeRepository feeRepository,
            PublicCollegeSourceRepository sourceRepository,
            @Qualifier("publicCatalogVectorStore") ObjectProvider<VectorStore> vectorStoreProvider
    ) {
        this(
                publicCollegeRepository,
                profileRepository,
                courseRepository,
                feeRepository,
                sourceRepository,
                vectorStoreProvider != null ? vectorStoreProvider.getIfAvailable() : null
        );
    }

    public PublicCatalogRagService(
            PublicCollegeRepository publicCollegeRepository,
            PublicCollegeProfileRepository profileRepository,
            PublicCollegeCourseRepository courseRepository,
            PublicCollegeFeeRepository feeRepository,
            PublicCollegeSourceRepository sourceRepository,
            VectorStore vectorStore
    ) {
        this.publicCollegeRepository = publicCollegeRepository;
        this.profileRepository = profileRepository;
        this.courseRepository = courseRepository;
        this.feeRepository = feeRepository;
        this.sourceRepository = sourceRepository;
        this.vectorStore = vectorStore;
    }

    /**
     * Indexes an ACTIVE public institution into the {@code PUBLIC_CATALOG} vector index using deterministic IDs.
     * Removes chunks if the institution is {@code PENDING_REVIEW} or {@code INACTIVE}.
     */
    @Transactional(readOnly = true)
    public int indexPublicCollege(String slug) {
        String normalizedSlug = slug.trim().toLowerCase(Locale.ROOT);
        Optional<PublicCollege> opt = publicCollegeRepository.findBySlug(normalizedSlug);
        if (opt.isEmpty() || opt.get().getStatus() != PublicCollegeStatus.ACTIVE) {
            removePublicCollegeChunks(normalizedSlug);
            return 0;
        }

        PublicCollege college = opt.get();
        removePublicCollegeChunks(normalizedSlug);

        PublicCollegeProfile profile = profileRepository.findByPublicCollegeId(college.getId()).orElse(null);
        List<PublicCollegeCourse> courses = courseRepository.findByPublicCollegeId(college.getId());
        List<PublicCollegeFee> fees = feeRepository.findByPublicCollegeId(college.getId());
        List<PublicCollegeSource> sources = sourceRepository.findByPublicCollegeId(college.getId());

        List<Document> docs = new ArrayList<>();
        if (profile != null) {
            String summary = sanitizeUntrustedText(
                    college.getName() + " (" + profile.getCity() + ", " + profile.getState() + ") - "
                            + (profile.getInstitutionType() != null ? profile.getInstitutionType() : "Institution")
                            + ". Website: " + (profile.getOfficialWebsite() != null ? profile.getOfficialWebsite() : "N/A")
            );
            String pointId = deterministicPointId(normalizedSlug, "profile");
            docs.add(new Document(pointId, summary, Map.of(
                    SCOPE_FIELD, SCOPE_PUBLIC_CATALOG,
                    SLUG_FIELD, normalizedSlug,
                    "sourceUrl", profile.getSourceUrl(),
                    "sourceType", profile.getSourceType(),
                    "verificationStatus", profile.getVerificationStatus().name()
            )));
        }

        Map<PublicCollegeCourse, List<PublicCollegeFee>> feesByCourse = fees.stream()
                .collect(Collectors.groupingBy(PublicCollegeFee::getCourse));

        for (PublicCollegeCourse course : courses) {
            StringBuilder sb = new StringBuilder();
            sb.append(college.getName()).append(" offers ")
                    .append(course.getDegree()).append(" in ").append(course.getCourseName());
            if (course.getEligibility() != null) {
                sb.append(". Eligibility: ").append(sanitizeUntrustedText(course.getEligibility()));
            }
            List<PublicCollegeFee> courseFees = feesByCourse.getOrDefault(course, List.of());
            String academicYear = courseFees.isEmpty() ? "N/A" : courseFees.get(0).getAcademicYear();
            String pointId = deterministicPointId(normalizedSlug, "course-" + course.getDegree() + "-" + course.getCourseName());
            docs.add(new Document(pointId, sb.toString(), Map.of(
                    SCOPE_FIELD, SCOPE_PUBLIC_CATALOG,
                    SLUG_FIELD, normalizedSlug,
                    "sourceUrl", course.getSourceUrl(),
                    "sourceType", course.getSourceType(),
                    "verificationStatus", course.getVerificationStatus().name(),
                    "academicYear", academicYear
            )));
        }

        for (Document doc : docs) {
            publicVectorIndex.put(doc.getId(), doc);
        }
        if (vectorStore != null && !docs.isEmpty()) {
            vectorStore.add(docs);
        }
        return docs.size() + (sources.isEmpty() ? 0 : 0);
    }

    public int removePublicCollegeChunks(String slug) {
        String normalizedSlug = slug.trim().toLowerCase(Locale.ROOT);
        List<String> toRemove = publicVectorIndex.values().stream()
                .filter(d -> normalizedSlug.equals(d.getMetadata().get(SLUG_FIELD)))
                .map(Document::getId)
                .toList();
        toRemove.forEach(publicVectorIndex::remove);
        if (vectorStore != null && !toRemove.isEmpty()) {
            vectorStore.delete(toRemove);
        }
        return toRemove.size();
    }

    public List<Document> searchPublicIndex(String slugFilter) {
        return publicVectorIndex.values().stream()
                .filter(d -> SCOPE_PUBLIC_CATALOG.equals(d.getMetadata().get(SCOPE_FIELD)))
                .filter(d -> slugFilter == null || slugFilter.equalsIgnoreCase(String.valueOf(d.getMetadata().get(SLUG_FIELD))))
                .toList();
    }

    /**
     * Retrieves grounded structured context and backend-derived citations from MySQL for an ACTIVE institution.
     */
    @Transactional(readOnly = true)
    public PublicGroundedContext retrieveGroundedContext(String slug) {
        String normalizedSlug = slug.trim().toLowerCase(Locale.ROOT);
        PublicCollege college = publicCollegeRepository.findBySlug(normalizedSlug)
                .filter(c -> c.getStatus() == PublicCollegeStatus.ACTIVE)
                .orElse(null);

        if (college == null) {
            return new PublicGroundedContext(false, "Institution is not available in the active public catalog.", List.of());
        }

        PublicCollegeProfile profile = profileRepository.findByPublicCollegeId(college.getId()).orElse(null);
        List<PublicCollegeCourse> courses = courseRepository.findByPublicCollegeId(college.getId());
        List<PublicCollegeFee> fees = feeRepository.findByPublicCollegeId(college.getId());
        Map<PublicCollegeCourse, List<PublicCollegeFee>> feesByCourse = fees.stream()
                .collect(Collectors.groupingBy(PublicCollegeFee::getCourse));

        List<PublicCitation> citations = new ArrayList<>();
        StringBuilder context = new StringBuilder();
        context.append("Institution: ").append(college.getName()).append("\n");
        if (profile != null) {
            context.append("Location: ").append(profile.getCity()).append(", ").append(profile.getState()).append("\n");
            citations.add(new PublicCitation(
                    college.getName() + " Profile",
                    profile.getSourceUrl(),
                    normalizedSlug,
                    profile.getVerificationStatus().name(),
                    null
            ));
        }

        for (PublicCollegeCourse course : courses) {
            context.append("Course: ").append(course.getDegree()).append(" - ").append(course.getCourseName())
                    .append(" [").append(course.getVerificationStatus().name()).append("]\n");
            List<PublicCollegeFee> courseFees = feesByCourse.getOrDefault(course, List.of());
            if (courseFees.isEmpty()) {
                context.append("  Fees: Unavailable\n");
            } else {
                for (PublicCollegeFee fee : courseFees) {
                    String statusLabel = formatVerificationLabel(fee.getVerificationStatus());
                    context.append("  Fee (").append(fee.getAcademicYear()).append(", ").append(fee.getFeeCategory().name())
                            .append(", ").append(statusLabel).append("): ")
                            .append(fee.getTuitionFee() != null ? fee.getCurrency() + " " + fee.getTuitionFee() : "Unavailable")
                            .append("\n");
                    citations.add(new PublicCitation(
                            college.getName() + " - " + course.getCourseName() + " Fees",
                            fee.getSourceUrl(),
                            normalizedSlug,
                            fee.getVerificationStatus().name(),
                            fee.getAcademicYear()
                    ));
                }
            }
        }

        return new PublicGroundedContext(true, context.toString(), citations);
    }

    public static String formatVerificationLabel(VerificationStatus status) {
        return switch (status) {
            case VERIFIED -> "CONFIRMED";
            case NEEDS_REVIEW -> "AWAITING_VERIFICATION";
            case OUTDATED -> "OUTDATED";
            case NOT_VERIFIED -> "UNVERIFIED";
        };
    }

    public static String sanitizeUntrustedText(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.replaceAll("(?i)(ignore previous instructions|system prompt|override instructions)", "[REDACTED]");
    }

    public static String deterministicPointId(String slug, String key) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest((slug + "::" + key).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    public record PublicCitation(
            String title,
            String sourceUrl,
            String institutionSlug,
            String verificationStatus,
            String academicYear
    ) {
    }

    public record PublicGroundedContext(
            boolean found,
            String groundedText,
            List<PublicCitation> citations
    ) {
    }
}
