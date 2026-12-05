package com.college.enquiry.service;

import com.college.enquiry.dto.Phase4EnquiryDtos.AdminEnquiryDetailResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.AdminEnquirySummary;
import com.college.enquiry.dto.Phase4EnquiryDtos.CollegeDashboardResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.EnquiryResponseItem;
import com.college.enquiry.dto.Phase4EnquiryDtos.PagedEnquiryResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.StatusHistoryItem;
import com.college.enquiry.dto.Phase4EnquiryDtos.StudentEnquiryDetailResponse;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.DocumentStatus;
import com.college.enquiry.entity.EnquiryEntity;
import com.college.enquiry.entity.EnquiryResponseEntity;
import com.college.enquiry.entity.EnquiryResponseType;
import com.college.enquiry.entity.EnquiryStatus;
import com.college.enquiry.entity.EnquiryStatusHistory;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.NotificationPreference;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.mail.TransactionalEmailEvent;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.DocumentRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.EnquiryResponseRepository;
import com.college.enquiry.repository.EnquiryStatusHistoryRepository;
import com.college.enquiry.repository.MessageRepository;
import com.college.enquiry.repository.NotificationPreferenceRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.CollegeTenant;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Phase 4 enquiry triage, status workflow, staff assignment, official replies,
 * internal notes, and college admin dashboard KPIs.
 */
@Service
public class EnquiryWorkflowService {

    private final EnquiryRepository enquiryRepository;
    private final EnquiryResponseRepository responseRepository;
    private final EnquiryStatusHistoryRepository statusHistoryRepository;
    private final CollegeMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final DocumentRepository documentRepository;
    private final MessageRepository messageRepository;
    private final NotificationPreferenceRepository notificationPreferenceRepository;
    private final ApplicationEventPublisher eventPublisher;

    public EnquiryWorkflowService(
            EnquiryRepository enquiryRepository,
            EnquiryResponseRepository responseRepository,
            EnquiryStatusHistoryRepository statusHistoryRepository,
            CollegeMembershipRepository membershipRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            DocumentRepository documentRepository,
            MessageRepository messageRepository,
            NotificationPreferenceRepository notificationPreferenceRepository,
            ApplicationEventPublisher eventPublisher) {
        this.enquiryRepository = enquiryRepository;
        this.responseRepository = responseRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.membershipRepository = membershipRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.documentRepository = documentRepository;
        this.messageRepository = messageRepository;
        this.notificationPreferenceRepository = notificationPreferenceRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public PagedEnquiryResponse searchCollegeEnquiries(
            String collegeId,
            String status,
            String category,
            String assignedTo,
            boolean unassignedOnly,
            String search,
            int page,
            int size) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        String normalizedStatus = (status != null && !status.isBlank())
                ? EnquiryStatus.fromString(status).name()
                : null;
        String normalizedCategory = (category != null && !category.isBlank())
                ? category.trim().toUpperCase()
                : null;
        String normalizedAssignedTo = (assignedTo != null && !assignedTo.isBlank())
                ? assignedTo.trim()
                : null;
        String normalizedSearch = (search != null && !search.isBlank())
                ? search.trim()
                : null;

        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);

        Page<EnquiryEntity> result = enquiryRepository.searchCollegeEnquiries(
                normalizedCollegeId,
                normalizedStatus,
                normalizedCategory,
                normalizedAssignedTo,
                unassignedOnly,
                normalizedSearch,
                PageRequest.of(safePage, safeSize)
        );

        List<AdminEnquirySummary> items = result.getContent().stream()
                .map(this::toAdminSummary)
                .toList();

        return new PagedEnquiryResponse(
                items,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public AdminEnquiryDetailResponse getAdminEnquiryDetail(String enquiryId, String collegeId) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        EnquiryEntity entity = enquiryRepository.findByEnquiryIdAndCollegeId(enquiryId, normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));

        List<EnquiryResponseItem> responses = responseRepository.findAllByEnquiryIdWithAuthor(entity.getId())
                .stream()
                .map(this::toResponseItem)
                .toList();

        List<StatusHistoryItem> history = statusHistoryRepository.findByEnquiryIdWithUser(entity.getId())
                .stream()
                .map(this::toHistoryItem)
                .toList();

        User assignee = entity.getAssignedToUser();
        return new AdminEnquiryDetailResponse(
                entity.getEnquiryId(),
                entity.getCollegeId(),
                entity.getStudentName(),
                entity.getStudentEmail(),
                entity.getCategory(),
                entity.getQuestion(),
                entity.getStatus(),
                entity.getReceivedAt(),
                assignee != null ? assignee.getUserId() : null,
                assignee != null ? assignee.getFullName() : null,
                responses,
                history
        );
    }

    @Transactional
    public AdminEnquiryDetailResponse updateStatus(
            String enquiryId,
            String collegeId,
            UserPrincipal actor,
            String rawStatus,
            String note) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        EnquiryStatus targetStatus = EnquiryStatus.fromString(rawStatus);
        EnquiryEntity entity = enquiryRepository.findByEnquiryIdAndCollegeId(enquiryId, normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));

        EnquiryStatus currentStatus = EnquiryStatus.fromString(entity.getStatus());
        currentStatus.requireValidTransition(targetStatus);

        String previousStatus = currentStatus.name();
        entity.setStatus(targetStatus.name());
        enquiryRepository.save(entity);

        User actorUser = userRepository.getReferenceById(actor.getId());
        statusHistoryRepository.save(new EnquiryStatusHistory(
                entity,
                actorUser,
                previousStatus,
                targetStatus.name(),
                note != null && !note.isBlank() ? note.trim() : null
        ));

        if (!targetStatus.name().equals(previousStatus)) {
            if (entity.getUser() != null) {
                notificationService.notifyUser(
                        entity.getUser(),
                        "ENQUIRY_STATUS_UPDATED",
                        "Enquiry status updated",
                        "Your enquiry to " + normalizedCollegeId + " is now " + targetStatus.name() + ".",
                        entity.getEnquiryId()
                );
            }
            if (shouldSendEnquiryEmail(entity)) {
                eventPublisher.publishEvent(TransactionalEmailEvent.enquiryUpdate(
                        entity.getStudentEmail(),
                        entity.getStudentName(),
                        normalizedCollegeId,
                        entity.getEnquiryId(),
                        targetStatus.name(),
                        "Your enquiry status changed to " + targetStatus.name() + "."
                ));
            }
        }

        return getAdminEnquiryDetail(enquiryId, normalizedCollegeId);
    }

    @Transactional
    public AdminEnquiryDetailResponse assignEnquiry(
            String enquiryId,
            College college,
            String assignedToUserId) {
        EnquiryEntity entity = enquiryRepository.findByEnquiryIdAndCollegeId(enquiryId, college.getCollegeId())
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));

        if (assignedToUserId == null || assignedToUserId.isBlank()) {
            entity.setAssignedToUser(null);
            enquiryRepository.save(entity);
            return getAdminEnquiryDetail(enquiryId, college.getCollegeId());
        }

        User targetUser = userRepository.findByUserId(assignedToUserId.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Staff user not found"));

        CollegeMembership membership = membershipRepository
                .findByUserIdAndCollegeId(targetUser.getId(), college.getId())
                .orElseThrow(() -> new AccessDeniedException(
                        "Target user is not a member of this college"));

        if (membership.getStatus() != MembershipStatus.ACTIVE
                || (membership.getRole() != MembershipRole.COLLEGE_STAFF
                && membership.getRole() != MembershipRole.COLLEGE_ADMIN)) {
            throw new AccessDeniedException("Target user must hold an ACTIVE staff or admin role in this college");
        }

        entity.setAssignedToUser(targetUser);
        enquiryRepository.save(entity);

        notificationService.notifyUser(
                targetUser,
                "ENQUIRY_ASSIGNED",
                "Enquiry assigned to you",
                "Enquiry " + entity.getEnquiryId() + " (" + entity.getCategory() + ") was assigned to you.",
                entity.getEnquiryId()
        );

        return getAdminEnquiryDetail(enquiryId, college.getCollegeId());
    }

    @Transactional
    public EnquiryResponseItem addResponse(
            String enquiryId,
            String collegeId,
            UserPrincipal actor,
            EnquiryResponseType responseType,
            String body) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        EnquiryEntity entity = enquiryRepository.findByEnquiryIdAndCollegeId(enquiryId, normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));

        User author = userRepository.getReferenceById(actor.getId());
        EnquiryResponseEntity saved = responseRepository.save(new EnquiryResponseEntity(
                UUID.randomUUID().toString(),
                entity,
                author,
                responseType,
                body.trim()
        ));

        if (responseType == EnquiryResponseType.PUBLIC) {
            String previousStatus = entity.getStatus();
            if (EnquiryStatus.RECEIVED.name().equals(previousStatus)
                    || EnquiryStatus.IN_REVIEW.name().equals(previousStatus)) {
                entity.setStatus(EnquiryStatus.RESPONDED.name());
                enquiryRepository.save(entity);
                statusHistoryRepository.save(new EnquiryStatusHistory(
                        entity,
                        author,
                        previousStatus,
                        EnquiryStatus.RESPONDED.name(),
                        "Official reply posted"
                ));
            }

            if (entity.getUser() != null) {
                notificationService.notifyUser(
                        entity.getUser(),
                        "ENQUIRY_REPLY",
                        "New official reply from " + normalizedCollegeId,
                        "A college representative replied to your enquiry (" + entity.getCategory() + ").",
                        entity.getEnquiryId()
                );
            }
            if (shouldSendEnquiryEmail(entity)) {
                eventPublisher.publishEvent(TransactionalEmailEvent.enquiryUpdate(
                        entity.getStudentEmail(),
                        entity.getStudentName(),
                        normalizedCollegeId,
                        entity.getEnquiryId(),
                        entity.getStatus(),
                        "A college representative posted an official reply to your enquiry."
                ));
            }
        }

        return new EnquiryResponseItem(
                saved.getResponseId(),
                saved.getResponseType().name(),
                saved.getBody(),
                actor.getUserId(),
                actor.getFullName(),
                saved.getCreatedAt()
        );
    }

    private boolean shouldSendEnquiryEmail(EnquiryEntity entity) {
        if (entity.getStudentEmail() == null || entity.getStudentEmail().isBlank()) {
            return false;
        }
        if (entity.getUser() == null) {
            return true;
        }
        return notificationPreferenceRepository.findByUser_Id(entity.getUser().getId())
                .map(NotificationPreference::isEmailEnquiryUpdates)
                .orElse(true);
    }

    @Transactional(readOnly = true)
    public CollegeDashboardResponse getCollegeDashboard(College college) {
        String slug = college.getCollegeId();
        long total = enquiryRepository.countByCollegeId(slug);
        long open = enquiryRepository.countByCollegeIdAndStatusIn(
                slug, List.of(EnquiryStatus.RECEIVED.name(), EnquiryStatus.IN_REVIEW.name()));
        long received = enquiryRepository.countByCollegeIdAndStatusIn(
                slug, List.of(EnquiryStatus.RECEIVED.name()));
        long inReview = enquiryRepository.countByCollegeIdAndStatusIn(
                slug, List.of(EnquiryStatus.IN_REVIEW.name()));
        long unassigned = enquiryRepository.countByCollegeIdAndAssignedToUserIsNull(slug);
        long responded = enquiryRepository.countByCollegeIdAndStatusIn(
                slug, List.of(EnquiryStatus.RESPONDED.name()));
        long resolvedOrClosed = enquiryRepository.countByCollegeIdAndStatusIn(
                slug, List.of(EnquiryStatus.RESOLVED.name(), EnquiryStatus.CLOSED.name()));
        long activeStaffCount = membershipRepository
                .findByCollegeIdAndStatus(college.getId(), MembershipStatus.ACTIVE)
                .size();

        long indexedDocsCount = documentRepository.countByCollege_IdAndStatus(
                college.getId(), DocumentStatus.INDEXED);
        long aiQueriesCount = messageRepository.countByCollege_Id(college.getId());

        return new CollegeDashboardResponse(
                college.getCollegeId(),
                college.getName(),
                total,
                open,
                unassigned,
                responded,
                resolvedOrClosed,
                activeStaffCount,
                indexedDocsCount,
                aiQueriesCount,
                inReview,
                received
        );
    }

    /**
     * Student-facing enquiry detail view. Strictly filters out INTERNAL_NOTE entries.
     */
    @Transactional(readOnly = true)
    public StudentEnquiryDetailResponse getStudentEnquiryDetail(String enquiryId, Long userId) {
        EnquiryEntity entity = enquiryRepository.findByEnquiryIdAndUser_Id(enquiryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));

        List<EnquiryResponseItem> publicResponses = responseRepository
                .findByEnquiryIdAndTypeWithAuthor(entity.getId(), EnquiryResponseType.PUBLIC)
                .stream()
                .map(this::toResponseItem)
                .toList();

        List<StatusHistoryItem> history = statusHistoryRepository.findByEnquiryIdWithUser(entity.getId())
                .stream()
                .map(this::toHistoryItem)
                .toList();

        return new StudentEnquiryDetailResponse(
                entity.getEnquiryId(),
                entity.getCollegeId(),
                entity.getStudentName(),
                entity.getStudentEmail(),
                entity.getCategory(),
                entity.getQuestion(),
                entity.getStatus(),
                entity.getReceivedAt(),
                publicResponses,
                history
        );
    }

    private AdminEnquirySummary toAdminSummary(EnquiryEntity e) {
        User assignee = e.getAssignedToUser();
        return new AdminEnquirySummary(
                e.getEnquiryId(),
                e.getCollegeId(),
                e.getStudentName(),
                e.getStudentEmail(),
                e.getCategory(),
                e.getQuestion(),
                e.getStatus(),
                e.getReceivedAt(),
                assignee != null ? assignee.getUserId() : null,
                assignee != null ? assignee.getFullName() : null
        );
    }

    private EnquiryResponseItem toResponseItem(EnquiryResponseEntity r) {
        return new EnquiryResponseItem(
                r.getResponseId(),
                r.getResponseType().name(),
                r.getBody(),
                r.getAuthor().getUserId(),
                r.getAuthor().getFullName(),
                r.getCreatedAt()
        );
    }

    private StatusHistoryItem toHistoryItem(EnquiryStatusHistory h) {
        return new StatusHistoryItem(
                h.getFromStatus(),
                h.getToStatus(),
                h.getChangedBy().getFullName(),
                h.getNote(),
                h.getCreatedAt()
        );
    }
}
