package com.college.enquiry.service;

import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.NotificationPreferencesDto;
import com.college.enquiry.dto.Phase6GovernanceDtos.StudentDataExportResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.StudentDocumentItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateNotificationPreferencesRequest;
import com.college.enquiry.dto.RagDtos.ConversationSummaryResponse;
import com.college.enquiry.dto.StudentPortalDtos.SavedCollegeItem;
import com.college.enquiry.dto.StudentPortalDtos.StudentProfileResponse;
import com.college.enquiry.entity.NotificationPreference;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.NotificationPreferenceRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Manages notification delivery preferences (J-04) and GDPR / DPDP Act data portability exports (L-09).
 */
@Service
public class ComplianceAndPreferencesService {

    private final NotificationPreferenceRepository preferenceRepository;
    private final UserRepository userRepository;
    private final StudentPortalService studentPortalService;
    private final EnquiryRepository enquiryRepository;
    private final ConversationService conversationService;
    private final StudentDocumentService studentDocumentService;

    public ComplianceAndPreferencesService(
            NotificationPreferenceRepository preferenceRepository,
            UserRepository userRepository,
            StudentPortalService studentPortalService,
            EnquiryRepository enquiryRepository,
            ConversationService conversationService,
            StudentDocumentService studentDocumentService) {
        this.preferenceRepository = preferenceRepository;
        this.userRepository = userRepository;
        this.studentPortalService = studentPortalService;
        this.enquiryRepository = enquiryRepository;
        this.conversationService = conversationService;
        this.studentDocumentService = studentDocumentService;
    }

    @Transactional(readOnly = true)
    public NotificationPreferencesDto getPreferences(Long userPkId) {
        return preferenceRepository.findByUser_Id(userPkId)
                .map(p -> new NotificationPreferencesDto(
                        p.isEmailEnquiryUpdates(),
                        p.isEmailAiDigest(),
                        p.isInAppEnabled(),
                        p.getUpdatedAt()
                ))
                .orElse(new NotificationPreferencesDto(true, false, true, null));
    }

    @Transactional
    public NotificationPreferencesDto updatePreferences(
            Long userPkId,
            UpdateNotificationPreferencesRequest request) {
        User user = userRepository.findById(userPkId)
                .orElseThrow(() -> new AccessDeniedException("Authentication is required"));
        NotificationPreference pref = preferenceRepository.findByUser_Id(userPkId)
                .orElseGet(() -> new NotificationPreference(user));
        pref.setEmailEnquiryUpdates(request.emailEnquiryUpdates());
        pref.setEmailAiDigest(request.emailAiDigest());
        pref.setInAppEnabled(request.inAppEnabled());
        NotificationPreference saved = preferenceRepository.save(pref);
        return new NotificationPreferencesDto(
                saved.isEmailEnquiryUpdates(),
                saved.isEmailAiDigest(),
                saved.isInAppEnabled(),
                saved.getUpdatedAt()
        );
    }

    @Transactional(readOnly = true)
    public boolean isInAppEnabledForUser(Long userPkId) {
        if (userPkId == null) {
            return true;
        }
        return preferenceRepository.findByUser_Id(userPkId)
                .map(NotificationPreference::isInAppEnabled)
                .orElse(true);
    }

    /**
     * Produces a redacted personal data export for the authenticated user (DPDP / GDPR L-09).
     * Never exposes password hashes, verification token hashes, tracking token hashes, or MFA secrets.
     */
    @Transactional(readOnly = true)
    public StudentDataExportResponse exportUserData(UserPrincipal principal) {
        if (principal == null || principal.getId() == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new AccessDeniedException("Authentication is required"));

        NotificationPreferencesDto prefs = getPreferences(user.getId());
        StudentProfileResponse profile = studentPortalService.getProfile(user.getId());
        List<SavedCollegeItem> savedColleges = studentPortalService.listSavedColleges(user.getId());
        List<EnquiryResponse> enquiries = enquiryRepository.findByUser_IdOrderByReceivedAtDesc(user.getId())
                .stream()
                .map(e -> new EnquiryResponse(
                        e.getEnquiryId(),
                        e.getCollegeId(),
                        e.getStudentName(),
                        e.getStudentEmail(),
                        e.getCategory(),
                        e.getQuestion(),
                        e.getStatus(),
                        e.getReceivedAt()
                ))
                .toList();
        List<ConversationSummaryResponse> conversations = conversationService.listStudentConversations(user.getId());
        List<StudentDocumentItem> docs = studentDocumentService.listPersonalDocuments(principal);

        return new StudentDataExportResponse(
                Instant.now(),
                user.getUserId(),
                user.getFullName(),
                user.getEmail(),
                user.isEmailVerified(),
                prefs,
                profile,
                savedColleges,
                enquiries,
                conversations,
                docs
        );
    }
}
