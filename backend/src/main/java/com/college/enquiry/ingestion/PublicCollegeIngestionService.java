package com.college.enquiry.ingestion;

import com.college.enquiry.entity.FeeCategory;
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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Validated, idempotent ingestion service for the public Indian college catalog.
 * Never writes to the tenant {@code colleges} registry.
 */
@Service
public class PublicCollegeIngestionService {

    private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]{2,50}$");

    private final PublicCollegeRepository publicCollegeRepository;
    private final PublicCollegeProfileRepository profileRepository;
    private final PublicCollegeCourseRepository courseRepository;
    private final PublicCollegeFeeRepository feeRepository;
    private final PublicCollegeSourceRepository sourceRepository;

    public PublicCollegeIngestionService(
            PublicCollegeRepository publicCollegeRepository,
            PublicCollegeProfileRepository profileRepository,
            PublicCollegeCourseRepository courseRepository,
            PublicCollegeFeeRepository feeRepository,
            PublicCollegeSourceRepository sourceRepository
    ) {
        this.publicCollegeRepository = publicCollegeRepository;
        this.profileRepository = profileRepository;
        this.courseRepository = courseRepository;
        this.feeRepository = feeRepository;
        this.sourceRepository = sourceRepository;
    }

    @Transactional
    public IngestionReport ingestBatch(List<CollegeIngestionRecord> records) {
        if (records == null || records.isEmpty()) {
            return new IngestionReport(0, 0, 0, 0, 0, 0, List.of());
        }

        int createdColleges = 0;
        int updatedProfiles = 0;
        int upsertedCourses = 0;
        int upsertedFees = 0;
        int rejectedRecords = 0;
        List<String> errors = new ArrayList<>();

        for (int i = 0; i < records.size(); i++) {
            CollegeIngestionRecord record = records.get(i);
            String validationError = validateRecord(record, i);
            if (validationError != null) {
                rejectedRecords++;
                errors.add(validationError);
                continue;
            }

            String slug = record.collegeSlug().trim().toLowerCase(Locale.ROOT);
            PublicCollege college = publicCollegeRepository.findBySlug(slug).orElse(null);
            if (college == null) {
                college = new PublicCollege();
                college.setSlug(slug);
                college.setName(record.collegeName().trim());
                college.setStatus(PublicCollegeStatus.PENDING_REVIEW);
                college = publicCollegeRepository.save(college);
                createdColleges++;
            } else if (!college.getName().equals(record.collegeName().trim())) {
                college.setName(record.collegeName().trim());
                college = publicCollegeRepository.save(college);
            }

            PublicCollegeProfile profile = profileRepository.findByPublicCollegeId(college.getId())
                    .orElseGet(PublicCollegeProfile::new);
            profile.setPublicCollege(college);
            profile.setOfficialWebsite(trimToNull(record.officialWebsite()));
            profile.setState(record.state().trim());
            profile.setDistrict(trimToNull(record.district()));
            profile.setCity(record.city().trim());
            profile.setAddress(trimToNull(record.address()));
            profile.setInstitutionType(trimToNull(record.institutionType()));
            profile.setAffiliatedUniversity(trimToNull(record.affiliatedUniversity()));
            profile.setAccreditation(trimToNull(record.accreditation()));
            profile.setSourceUrl(record.sourceUrl().trim());
            profile.setSourceType(record.sourceType().trim());
            profile.setDateCollected(record.dateCollected());
            profile.setLastVerifiedAt(record.lastVerifiedAt());
            profile.setVerificationStatus(
                    record.verificationStatus() != null ? record.verificationStatus() : VerificationStatus.NEEDS_REVIEW
            );
            profileRepository.save(profile);
            updatedProfiles++;

            upsertSource(
                    college,
                    record.sourceUrl(),
                    record.sourceType(),
                    record.dateCollected(),
                    record.lastVerifiedAt(),
                    record.verificationStatus()
            );

            if (record.courses() != null) {
                for (CollegeIngestionRecord.CourseRecord courseRec : record.courses()) {
                    PublicCollegeCourse course = courseRepository
                            .findByPublicCollegeIdAndDegreeIgnoreCaseAndCourseNameIgnoreCase(
                                    college.getId(),
                                    courseRec.degree().trim(),
                                    courseRec.courseName().trim()
                            )
                            .orElseGet(PublicCollegeCourse::new);
                    course.setPublicCollege(college);
                    course.setCourseName(courseRec.courseName().trim());
                    course.setDegree(courseRec.degree().trim());
                    course.setBranch(trimToNull(courseRec.branch()));
                    course.setDuration(trimToNull(courseRec.duration()));
                    course.setEligibility(trimToNull(courseRec.eligibility()));
                    course.setIntake(courseRec.intake());
                    course.setSourceUrl(courseRec.sourceUrl().trim());
                    course.setSourceType(courseRec.sourceType().trim());
                    course.setDateCollected(courseRec.dateCollected());
                    course.setLastVerifiedAt(courseRec.lastVerifiedAt());
                    course.setVerificationStatus(
                            courseRec.verificationStatus() != null
                                    ? courseRec.verificationStatus()
                                    : VerificationStatus.NEEDS_REVIEW
                    );
                    course = courseRepository.save(course);
                    upsertedCourses++;

                    upsertSource(
                            college,
                            courseRec.sourceUrl(),
                            courseRec.sourceType(),
                            courseRec.dateCollected(),
                            courseRec.lastVerifiedAt(),
                            courseRec.verificationStatus()
                    );

                    if (courseRec.fees() != null) {
                        for (CollegeIngestionRecord.FeeRecord feeRec : courseRec.fees()) {
                            PublicCollegeFee fee = feeRepository
                                    .findByPublicCollegeIdAndCourseIdAndAcademicYearAndFeeCategory(
                                            college.getId(),
                                            course.getId(),
                                            feeRec.academicYear().trim(),
                                            FeeCategory.GENERAL
                                    )
                                    .orElseGet(PublicCollegeFee::new);
                            fee.setPublicCollege(college);
                            fee.setCourse(course);
                            fee.setFeeCategory(FeeCategory.GENERAL);
                            fee.setTuitionFee(feeRec.tuitionFee());
                            fee.setHostelFee(feeRec.hostelFee());
                            fee.setCurrency(isBlank(feeRec.currency()) ? "INR" : feeRec.currency().trim().toUpperCase(Locale.ROOT));
                            fee.setAcademicYear(feeRec.academicYear().trim());
                            fee.setSourceUrl(feeRec.sourceUrl().trim());
                            fee.setSourceType(feeRec.sourceType().trim());
                            fee.setDateCollected(feeRec.dateCollected());
                            fee.setLastVerifiedAt(feeRec.lastVerifiedAt());
                            fee.setVerificationStatus(
                                    feeRec.verificationStatus() != null
                                            ? feeRec.verificationStatus()
                                            : VerificationStatus.NEEDS_REVIEW
                            );
                            feeRepository.save(fee);
                            upsertedFees++;

                            upsertSource(
                                    college,
                                    feeRec.sourceUrl(),
                                    feeRec.sourceType(),
                                    feeRec.dateCollected(),
                                    feeRec.lastVerifiedAt(),
                                    feeRec.verificationStatus()
                            );
                        }
                    }
                }
            }
        }

        return new IngestionReport(
                records.size(),
                createdColleges,
                updatedProfiles,
                upsertedCourses,
                upsertedFees,
                rejectedRecords,
                errors
        );
    }

    private void upsertSource(
            PublicCollege college,
            String rawUrl,
            String sourceType,
            LocalDate dateCollected,
            Instant lastVerifiedAt,
            VerificationStatus verificationStatus
    ) {
        String normalized = normalizeHttpsUrl(rawUrl);
        String hash = sha256Hex(normalized);
        PublicCollegeSource source = sourceRepository
                .findByPublicCollegeIdAndSourceUrlHash(college.getId(), hash)
                .orElseGet(() -> {
                    PublicCollegeSource created = new PublicCollegeSource();
                    created.setPublicCollege(college);
                    created.setSourceUrl(normalized);
                    created.setSourceUrlHash(hash);
                    created.setDateCollected(dateCollected);
                    return created;
                });
        source.setSourceType(sourceType.trim());
        source.setLastVerifiedAt(lastVerifiedAt);
        source.setVerificationStatus(
                verificationStatus != null ? verificationStatus : VerificationStatus.NEEDS_REVIEW
        );
        sourceRepository.save(source);
    }

    public static String normalizeHttpsUrl(String url) {
        URI uri = URI.create(url.trim());
        String scheme = uri.getScheme().toLowerCase(Locale.ROOT);
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        int port = uri.getPort();
        if (port == 443) {
            port = -1;
        }
        String path = uri.getRawPath();
        if (path != null && path.length() > 1 && path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        try {
            return new URI(scheme, uri.getUserInfo(), host, port, path, uri.getRawQuery(), null).toString();
        } catch (URISyntaxException ex) {
            return uri.toString();
        }
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 not available", ex);
        }
    }

    private String validateRecord(CollegeIngestionRecord record, int index) {
        if (record == null) {
            return "Record[" + index + "]: null record";
        }
        if (isBlank(record.collegeSlug()) || !SLUG_PATTERN.matcher(record.collegeSlug().trim().toLowerCase(Locale.ROOT)).matches()) {
            return "Record[" + index + "]: invalid collegeSlug";
        }
        if (isBlank(record.collegeName())) {
            return "Record[" + index + "]: collegeName is required";
        }
        if (isBlank(record.state()) || isBlank(record.city())) {
            return "Record[" + index + "]: state and city are required";
        }
        if (!isValidHttpsUrl(record.sourceUrl())) {
            return "Record[" + index + "]: sourceUrl must be a valid https:// URL";
        }
        if (isBlank(record.sourceType()) || record.dateCollected() == null) {
            return "Record[" + index + "]: sourceType and dateCollected are required";
        }
        if (record.courses() != null) {
            for (int c = 0; c < record.courses().size(); c++) {
                CollegeIngestionRecord.CourseRecord course = record.courses().get(c);
                if (course == null || isBlank(course.courseName()) || isBlank(course.degree())) {
                    return "Record[" + index + "].courses[" + c + "]: courseName and degree are required";
                }
                if (!isValidHttpsUrl(course.sourceUrl()) || isBlank(course.sourceType()) || course.dateCollected() == null) {
                    return "Record[" + index + "].courses[" + c + "]: valid https:// sourceUrl, sourceType, and dateCollected are required";
                }
                if (course.fees() != null) {
                    for (int f = 0; f < course.fees().size(); f++) {
                        CollegeIngestionRecord.FeeRecord fee = course.fees().get(f);
                        if (fee == null || isBlank(fee.academicYear())) {
                            return "Record[" + index + "].courses[" + c + "].fees[" + f + "]: academicYear is required";
                        }
                        if (!isValidHttpsUrl(fee.sourceUrl()) || isBlank(fee.sourceType()) || fee.dateCollected() == null) {
                            return "Record[" + index + "].courses[" + c + "].fees[" + f + "]: valid https:// sourceUrl, sourceType, and dateCollected are required";
                        }
                    }
                }
            }
        }
        return null;
    }

    private static boolean isValidHttpsUrl(String url) {
        if (isBlank(url)) {
            return false;
        }
        try {
            URI uri = URI.create(url.trim());
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && !uri.getHost().isBlank();
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
