package com.college.enquiry.service;

import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeCategoryCount;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeComparisonItem;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeDetail;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeDocumentSection;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeSummary;
import com.college.enquiry.dto.StudentPortalDtos.SavedCollegeItem;
import com.college.enquiry.dto.StudentPortalDtos.StudentDashboardResponse;
import com.college.enquiry.dto.StudentPortalDtos.StudentProfileResponse;
import com.college.enquiry.dto.StudentPortalDtos.UpdateStudentProfileRequest;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.DocumentCategory;
import com.college.enquiry.entity.DocumentChunkEntity;
import com.college.enquiry.entity.DocumentEntity;
import com.college.enquiry.entity.DocumentStatus;
import com.college.enquiry.entity.EnquiryStatus;
import com.college.enquiry.entity.SavedCollege;
import com.college.enquiry.entity.StudentProfile;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.ConversationRepository;
import com.college.enquiry.repository.DocumentChunkRepository;
import com.college.enquiry.repository.DocumentRepository;
import com.college.enquiry.repository.NotificationRepository;
import com.college.enquiry.repository.SavedCollegeRepository;
import com.college.enquiry.repository.StudentProfileRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.service.CollegeAiSettingsService.CollegeAiPublicProfile;
import com.college.enquiry.tenant.CollegeTenant;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/**
 * Service backing the authenticated student portal: dashboard KPIs, academic profile,
 * and saved colleges (C-01, C-02, C-04).
 */
@Service
public class StudentPortalService {

    private final UserRepository userRepository;
    private final StudentProfileRepository profileRepository;
    private final SavedCollegeRepository savedCollegeRepository;
    private final CollegeRepository collegeRepository;
    private final EnquiryService enquiryService;
    private final NotificationRepository notificationRepository;
    private final ConversationRepository conversationRepository;
    private final DocumentRepository documentRepository;
    private final DocumentChunkRepository documentChunkRepository;
    private final CollegeAiSettingsService collegeAiSettingsService;

    public StudentPortalService(
            UserRepository userRepository,
            StudentProfileRepository profileRepository,
            SavedCollegeRepository savedCollegeRepository,
            CollegeRepository collegeRepository,
            EnquiryService enquiryService,
            NotificationRepository notificationRepository,
            ConversationRepository conversationRepository,
            DocumentRepository documentRepository,
            DocumentChunkRepository documentChunkRepository,
            CollegeAiSettingsService collegeAiSettingsService) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.savedCollegeRepository = savedCollegeRepository;
        this.collegeRepository = collegeRepository;
        this.enquiryService = enquiryService;
        this.notificationRepository = notificationRepository;
        this.conversationRepository = conversationRepository;
        this.documentRepository = documentRepository;
        this.documentChunkRepository = documentChunkRepository;
        this.collegeAiSettingsService = collegeAiSettingsService;
    }

    @Transactional(readOnly = true)
    public StudentDashboardResponse getDashboard(Long userId) {
        List<EnquiryResponse> allEnquiries = enquiryService.getEnquiriesForStudent(userId);
        long openEnquiries = allEnquiries.stream()
                .filter(e -> EnquiryStatus.RECEIVED.name().equals(e.getStatus())
                        || EnquiryStatus.IN_REVIEW.name().equals(e.getStatus())
                        || EnquiryStatus.RESPONDED.name().equals(e.getStatus()))
                .count();
        long respondedEnquiriesCount = allEnquiries.stream()
                .filter(e -> EnquiryStatus.RESPONDED.name().equals(e.getStatus())
                        || EnquiryStatus.RESOLVED.name().equals(e.getStatus()))
                .count();
        long savedCollegesCount = savedCollegeRepository.findActiveByUserId(userId).size();
        long unreadNotificationsCount = notificationRepository.countByUser_IdAndReadFalse(userId);
        long aiChatsCount = conversationRepository.countByUser_Id(userId);
        List<EnquiryResponse> recent = allEnquiries.stream().limit(5).toList();

        return new StudentDashboardResponse(
                allEnquiries.size(),
                openEnquiries,
                savedCollegesCount,
                unreadNotificationsCount,
                recent,
                respondedEnquiriesCount,
                aiChatsCount
        );
    }

    @Transactional(readOnly = true)
    public StudentProfileResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        StudentProfile profile = profileRepository.findByUser_Id(userId).orElse(null);
        return toProfileResponse(user, profile);
    }

    @Transactional
    public StudentProfileResponse updateProfile(Long userId, UpdateStudentProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        StudentProfile profile = profileRepository.findByUser_Id(userId)
                .orElseGet(() -> new StudentProfile(user));

        profile.setPhone(trimToNull(request.phone()));
        profile.setCity(trimToNull(request.city()));
        profile.setState(trimToNull(request.state()));
        profile.setAcademicStream(trimToNull(request.academicStream()));
        profile.setTargetDegree(trimToNull(request.targetDegree()));
        profile.setGpaOrPercentage(trimToNull(request.gpaOrPercentage()));
        profile.setGraduationYear(request.graduationYear());

        StudentProfile saved = profileRepository.save(profile);
        return toProfileResponse(user, saved);
    }

    @Transactional(readOnly = true)
    public List<SavedCollegeItem> listSavedColleges(Long userId) {
        return savedCollegeRepository.findActiveByUserId(userId)
                .stream()
                .map(sc -> new SavedCollegeItem(
                        sc.getCollege().getCollegeId(),
                        sc.getCollege().getName(),
                        sc.getCollege().getStatus().name(),
                        sc.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public SavedCollegeItem saveCollege(Long userId, String collegeSlug) {
        String normalizedSlug = CollegeTenant.requireValid(collegeSlug);
        College college = collegeRepository.findByCollegeId(normalizedSlug)
                .orElseThrow(() -> new ResourceNotFoundException("College not found: " + normalizedSlug));
        if (college.getStatus() != CollegeStatus.ACTIVE) {
            throw new AccessDeniedException("Only active colleges can be saved");
        }
        User user = userRepository.getReferenceById(userId);
        SavedCollege saved = savedCollegeRepository.findByUser_IdAndCollege_Id(userId, college.getId())
                .orElseGet(() -> savedCollegeRepository.save(new SavedCollege(user, college)));

        return new SavedCollegeItem(
                college.getCollegeId(),
                college.getName(),
                college.getStatus().name(),
                saved.getCreatedAt()
        );
    }

    @Transactional
    public void removeSavedCollege(Long userId, String collegeSlug) {
        String normalizedSlug = CollegeTenant.requireValid(collegeSlug);
        collegeRepository.findByCollegeId(normalizedSlug).ifPresent(college ->
                savedCollegeRepository.deleteByUser_IdAndCollege_Id(userId, college.getId()));
    }

    @Transactional(readOnly = true)
    public List<PublicCollegeSummary> listActiveColleges() {
        return collegeRepository.findByStatusOrderByNameAsc(CollegeStatus.ACTIVE)
                .stream()
                .map(c -> new PublicCollegeSummary(c.getCollegeId(), c.getName(), c.getStatus().name()))
                .toList();
    }

    @Transactional(readOnly = true)
    public PublicCollegeDetail getPublicCollegeDetail(String collegeSlug) {
        College college = requireActivePublicCollege(collegeSlug);
        List<DocumentEntity> indexedDocs = documentRepository
                .findByCollege_IdAndStatusOrderByCreatedAtDesc(college.getId(), DocumentStatus.INDEXED);

        Map<DocumentCategory, Long> counts = new EnumMap<>(DocumentCategory.class);
        for (DocumentCategory cat : DocumentCategory.values()) {
            counts.put(cat, 0L);
        }

        List<PublicCollegeDocumentSection> coursesDocs = new ArrayList<>();
        List<PublicCollegeDocumentSection> feesDocs = new ArrayList<>();
        List<PublicCollegeDocumentSection> otherDocs = new ArrayList<>();

        for (DocumentEntity doc : indexedDocs) {
            counts.put(doc.getCategory(), counts.getOrDefault(doc.getCategory(), 0L) + 1L);
            PublicCollegeDocumentSection section = toPublicDocSection(doc);
            if (doc.getCategory() == DocumentCategory.COURSES) {
                coursesDocs.add(section);
            } else if (doc.getCategory() == DocumentCategory.FEES) {
                feesDocs.add(section);
            } else {
                otherDocs.add(section);
            }
        }

        List<PublicCollegeCategoryCount> categoryCounts = new ArrayList<>();
        for (DocumentCategory cat : DocumentCategory.values()) {
            categoryCounts.add(new PublicCollegeCategoryCount(cat.name(), counts.getOrDefault(cat, 0L)));
        }

        CollegeAiPublicProfile aiProfile = collegeAiSettingsService.toPublicProfile(college);

        return new PublicCollegeDetail(
                college.getCollegeId(),
                college.getName(),
                college.getStatus().name(),
                aiProfile.assistantName(),
                aiProfile.welcomeMessage(),
                indexedDocs.size(),
                categoryCounts,
                coursesDocs,
                feesDocs,
                otherDocs,
                college.getUpdatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<PublicCollegeComparisonItem> comparePublicColleges(List<String> rawCollegeIds) {
        if (rawCollegeIds == null || rawCollegeIds.isEmpty()) {
            throw new IllegalArgumentException("Provide at least one college identifier to compare");
        }
        LinkedHashSet<String> normalizedSlugs = new LinkedHashSet<>();
        for (String raw : rawCollegeIds) {
            if (raw != null && !raw.isBlank()) {
                normalizedSlugs.add(CollegeTenant.requireValid(raw));
            }
        }
        if (normalizedSlugs.isEmpty() || normalizedSlugs.size() > 4) {
            throw new IllegalArgumentException("Select between 1 and 4 active colleges to compare");
        }

        List<PublicCollegeComparisonItem> items = new ArrayList<>();
        for (String slug : normalizedSlugs) {
            College college = requireActivePublicCollege(slug);
            List<DocumentEntity> indexedDocs = documentRepository
                    .findByCollege_IdAndStatusOrderByCreatedAtDesc(college.getId(), DocumentStatus.INDEXED);

            Map<DocumentCategory, Long> counts = new EnumMap<>(DocumentCategory.class);
            for (DocumentCategory cat : DocumentCategory.values()) {
                counts.put(cat, 0L);
            }
            List<PublicCollegeDocumentSection> coursesHighlights = new ArrayList<>();
            List<PublicCollegeDocumentSection> feesHighlights = new ArrayList<>();

            for (DocumentEntity doc : indexedDocs) {
                counts.put(doc.getCategory(), counts.getOrDefault(doc.getCategory(), 0L) + 1L);
                if (doc.getCategory() == DocumentCategory.COURSES && coursesHighlights.size() < 3) {
                    coursesHighlights.add(toPublicDocSection(doc));
                } else if (doc.getCategory() == DocumentCategory.FEES && feesHighlights.size() < 3) {
                    feesHighlights.add(toPublicDocSection(doc));
                }
            }

            CollegeAiPublicProfile aiProfile = collegeAiSettingsService.toPublicProfile(college);

            items.add(new PublicCollegeComparisonItem(
                    college.getCollegeId(),
                    college.getName(),
                    college.getStatus().name(),
                    aiProfile.assistantName(),
                    indexedDocs.size(),
                    counts.getOrDefault(DocumentCategory.COURSES, 0L),
                    counts.getOrDefault(DocumentCategory.FEES, 0L),
                    counts.getOrDefault(DocumentCategory.ADMISSIONS, 0L),
                    counts.getOrDefault(DocumentCategory.SCHOLARSHIPS, 0L),
                    counts.getOrDefault(DocumentCategory.HOSTEL, 0L),
                    coursesHighlights,
                    feesHighlights,
                    college.getUpdatedAt()
            ));
        }
        return items;
    }

    private College requireActivePublicCollege(String collegeSlug) {
        String normalizedSlug = CollegeTenant.requireValid(collegeSlug);
        College college = collegeRepository.findByCollegeId(normalizedSlug)
                .orElseThrow(() -> new ResourceNotFoundException("College not found: " + normalizedSlug));
        if (college.getStatus() != CollegeStatus.ACTIVE) {
            throw new AccessDeniedException("Target college is not active");
        }
        return college;
    }

    private PublicCollegeDocumentSection toPublicDocSection(DocumentEntity doc) {
        String excerpt = documentChunkRepository.findFirstByDocument_IdOrderByChunkIndexAsc(doc.getId())
                .map(DocumentChunkEntity::getContent)
                .map(text -> {
                    String cleaned = text.replaceAll("\\s+", " ").trim();
                    return cleaned.length() > 320 ? cleaned.substring(0, 320).trim() + "..." : cleaned;
                })
                .orElse(null);

        return new PublicCollegeDocumentSection(
                doc.getDocumentId(),
                doc.getFilename(),
                doc.getCategory().name(),
                doc.getPageCount(),
                doc.getChunkCount(),
                excerpt,
                doc.getUpdatedAt()
        );
    }

    private StudentProfileResponse toProfileResponse(User user, StudentProfile profile) {
        return new StudentProfileResponse(
                user.getUserId(),
                user.getFullName(),
                user.getEmail(),
                profile != null ? profile.getPhone() : null,
                profile != null ? profile.getCity() : null,
                profile != null ? profile.getState() : null,
                profile != null ? profile.getAcademicStream() : null,
                profile != null ? profile.getTargetDegree() : null,
                profile != null ? profile.getGpaOrPercentage() : null,
                profile != null ? profile.getGraduationYear() : null,
                profile != null ? profile.getUpdatedAt() : user.getUpdatedAt()
        );
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
