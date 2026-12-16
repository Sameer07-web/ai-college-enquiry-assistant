package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.rag.PublicCatalogRagService;
import com.college.enquiry.service.ChatService;
import com.college.enquiry.entity.PublicCollege;
import com.college.enquiry.entity.PublicCollegeCourse;
import com.college.enquiry.entity.PublicCollegeFee;
import com.college.enquiry.entity.PublicCollegeProfile;
import com.college.enquiry.entity.PublicCollegeSource;
import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.repository.PublicCollegeCourseRepository;
import com.college.enquiry.repository.PublicCollegeFeeRepository;
import com.college.enquiry.repository.PublicCollegeProfileRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import com.college.enquiry.repository.PublicCollegeSourceRepository;
import com.college.enquiry.exception.ResourceNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Public read-only discovery API for ACTIVE institutions in the public Indian college catalog.
 */
@RestController
@RequestMapping("/api/v1/public/colleges")
public class PublicCatalogController {

    private final PublicCollegeRepository publicCollegeRepository;
    private final PublicCollegeProfileRepository profileRepository;
    private final PublicCollegeCourseRepository courseRepository;
    private final PublicCollegeFeeRepository feeRepository;
    private final PublicCollegeSourceRepository sourceRepository;
    private final ChatService chatService;

    public PublicCatalogController(
            PublicCollegeRepository publicCollegeRepository,
            PublicCollegeProfileRepository profileRepository,
            PublicCollegeCourseRepository courseRepository,
            PublicCollegeFeeRepository feeRepository,
            PublicCollegeSourceRepository sourceRepository,
            ChatService chatService
    ) {
        this.publicCollegeRepository = publicCollegeRepository;
        this.profileRepository = profileRepository;
        this.courseRepository = courseRepository;
        this.feeRepository = feeRepository;
        this.sourceRepository = sourceRepository;
        this.chatService = chatService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<PublicCatalogSummary>>> listPublicColleges(
            @RequestParam(value = "q", required = false) String q,
            @RequestParam(value = "state", required = false) String state,
            @RequestParam(value = "city", required = false) String city,
            @RequestParam(value = "degree", required = false) String degree,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size
    ) {
        List<PublicCollege> active = publicCollegeRepository.findByStatusOrderByNameAsc(PublicCollegeStatus.ACTIVE);
        List<PublicCatalogSummary> filtered = active.stream()
                .filter(c -> q == null || q.isBlank()
                        || c.getName().toLowerCase(Locale.ROOT).contains(q.trim().toLowerCase(Locale.ROOT)))
                .map(c -> {
                    PublicCollegeProfile profile = profileRepository.findByPublicCollegeId(c.getId()).orElse(null);
                    List<PublicCollegeCourse> courses = courseRepository.findByPublicCollegeId(c.getId());
                    return new PublicCatalogSummary(c, profile, courses);
                })
                .filter(item -> state == null || state.isBlank()
                        || (item.state() != null && item.state().equalsIgnoreCase(state.trim())))
                .filter(item -> city == null || city.isBlank()
                        || (item.city() != null && item.city().equalsIgnoreCase(city.trim())))
                .filter(item -> degree == null || degree.isBlank()
                        || item.degrees().stream().anyMatch(d -> d.equalsIgnoreCase(degree.trim())))
                .sorted(Comparator.comparing(PublicCatalogSummary::name))
                .skip((long) Math.max(page, 0) * Math.max(size, 1))
                .limit(Math.max(size, 1))
                .toList();

        return ResponseEntity.ok(ApiResponse.success(filtered));
    }

    @GetMapping("/compare")
    public ResponseEntity<ApiResponse<List<PublicCatalogDetail>>> comparePublicColleges(
            @RequestParam("slugs") List<String> slugs
    ) {
        List<PublicCatalogDetail> details = slugs.stream()
                .map(slug -> publicCollegeRepository.findBySlug(slug.trim().toLowerCase(Locale.ROOT))
                        .filter(c -> c.getStatus() == PublicCollegeStatus.ACTIVE)
                        .map(this::buildDetail)
                        .orElseThrow(() -> new ResourceNotFoundException("Public college not found: " + slug)))
                .toList();
        return ResponseEntity.ok(ApiResponse.success(details));
    }

    @PostMapping("/{slug}/ask")
    public ResponseEntity<ApiResponse<ChatService.PublicCatalogChatResponse>> askPublicCollege(
            @PathVariable("slug") String slug,
            @Valid @RequestBody PublicAskRequest request
    ) {
        ChatService.PublicCatalogChatResponse response = chatService.askPublicCatalog(slug, request.question());
        if (!response.found()) {
            throw new ResourceNotFoundException("Public college not found: " + slug);
        }
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    public record PublicAskRequest(
            @NotBlank(message = "Question is required")
            @Size(max = 1000, message = "Question must be at most 1000 characters")
            String question
    ) {
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ApiResponse<PublicCatalogDetail>> getPublicCollegeDetail(@PathVariable("slug") String slug) {
        PublicCollege college = publicCollegeRepository.findBySlug(slug.trim().toLowerCase(Locale.ROOT))
                .filter(c -> c.getStatus() == PublicCollegeStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException("Public college not found: " + slug));
        return ResponseEntity.ok(ApiResponse.success(buildDetail(college)));
    }

    private PublicCatalogDetail buildDetail(PublicCollege college) {
        PublicCollegeProfile profile = profileRepository.findByPublicCollegeId(college.getId()).orElse(null);
        List<PublicCollegeCourse> courses = courseRepository.findByPublicCollegeId(college.getId());
        Map<Long, List<PublicCollegeFee>> feesByCourse = feeRepository.findByPublicCollegeId(college.getId()).stream()
                .collect(Collectors.groupingBy(f -> f.getCourse().getId()));
        List<PublicCollegeSource> sources = sourceRepository.findByPublicCollegeId(college.getId());

        List<CourseDto> courseDtos = courses.stream()
                .map(course -> new CourseDto(
                        course.getCourseName(),
                        course.getDegree(),
                        course.getBranch(),
                        course.getDuration(),
                        course.getEligibility(),
                        course.getIntake(),
                        course.getVerificationStatus().name(),
                        feesByCourse.getOrDefault(course.getId(), List.of()).stream()
                                .map(f -> new FeeDto(
                                        f.getFeeCategory().name(),
                                        f.getTuitionFee(),
                                        f.getHostelFee(),
                                        f.getCurrency(),
                                        f.getAcademicYear(),
                                        f.getVerificationStatus().name(),
                                        f.getSourceUrl()
                                ))
                                .toList()
                ))
                .toList();

        List<SourceDto> sourceDtos = sources.stream()
                .map(s -> new SourceDto(
                        s.getSourceUrl(),
                        s.getSourceType(),
                        s.getDateCollected(),
                        s.getLastVerifiedAt(),
                        s.getVerificationStatus().name()
                ))
                .toList();

        return new PublicCatalogDetail(
                college.getSlug(),
                college.getName(),
                college.getStatus().name(),
                profile != null ? profile.getOfficialWebsite() : null,
                profile != null ? profile.getState() : null,
                profile != null ? profile.getDistrict() : null,
                profile != null ? profile.getCity() : null,
                profile != null ? profile.getAddress() : null,
                profile != null ? profile.getInstitutionType() : null,
                profile != null ? profile.getAffiliatedUniversity() : null,
                profile != null ? profile.getAccreditation() : null,
                profile != null ? profile.getVerificationStatus().name() : null,
                courseDtos,
                sourceDtos
        );
    }

    public record PublicCatalogSummary(
            String slug,
            String name,
            String state,
            String city,
            String institutionType,
            String accreditation,
            String verificationStatus,
            List<String> degrees
    ) {
        public PublicCatalogSummary(PublicCollege college, PublicCollegeProfile profile, List<PublicCollegeCourse> courses) {
            this(
                    college.getSlug(),
                    college.getName(),
                    profile != null ? profile.getState() : null,
                    profile != null ? profile.getCity() : null,
                    profile != null ? profile.getInstitutionType() : null,
                    profile != null ? profile.getAccreditation() : null,
                    profile != null ? profile.getVerificationStatus().name() : null,
                    courses.stream().map(PublicCollegeCourse::getDegree).distinct().toList()
            );
        }
    }

    public record PublicCatalogDetail(
            String slug,
            String name,
            String status,
            String officialWebsite,
            String state,
            String district,
            String city,
            String address,
            String institutionType,
            String affiliatedUniversity,
            String accreditation,
            String verificationStatus,
            List<CourseDto> courses,
            List<SourceDto> sources
    ) {
    }

    public record CourseDto(
            String courseName,
            String degree,
            String branch,
            String duration,
            String eligibility,
            Integer intake,
            String verificationStatus,
            List<FeeDto> fees
    ) {
    }

    public record FeeDto(
            String feeCategory,
            BigDecimal tuitionFee,
            BigDecimal hostelFee,
            String currency,
            String academicYear,
            String verificationStatus,
            String sourceUrl
    ) {
    }

    public record SourceDto(
            String sourceUrl,
            String sourceType,
            LocalDate dateCollected,
            Instant lastVerifiedAt,
            String verificationStatus
    ) {
    }
}
