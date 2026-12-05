package com.college.enquiry.service;

import com.college.enquiry.dto.Phase6GovernanceDtos.CollegeAnalyticsResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.CountByKeyItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.FrequentQuestionItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.PlatformAnalyticsResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.RolePermissionItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.TenantAnalyticsRow;
import com.college.enquiry.dto.Phase6GovernanceDtos.TrendPoint;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.DocumentStatus;
import com.college.enquiry.entity.EnquiryEntity;
import com.college.enquiry.entity.MessageEntity;
import com.college.enquiry.entity.RolePermission;
import com.college.enquiry.entity.TenantSubscription;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.DocumentRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.MessageFeedbackRepository;
import com.college.enquiry.repository.MessageRepository;
import com.college.enquiry.repository.RolePermissionRepository;
import com.college.enquiry.repository.TenantSubscriptionRepository;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.TenantAccessService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * Generates college-scoped & platform-wide analytics metrics (K-01..K-04),
 * formula-injection-safe CSV exports (E-06), and institutional role-permission matrix views (F-06).
 */
@Service
public class CollegeAnalyticsService {

    private static final DateTimeFormatter ISO_DAY = DateTimeFormatter.ISO_LOCAL_DATE.withZone(ZoneOffset.UTC);

    private final TenantAccessService tenantAccessService;
    private final CollegeRepository collegeRepository;
    private final EnquiryRepository enquiryRepository;
    private final DocumentRepository documentRepository;
    private final MessageRepository messageRepository;
    private final MessageFeedbackRepository feedbackRepository;
    private final TenantSubscriptionRepository subscriptionRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final AuditService auditService;

    public CollegeAnalyticsService(
            TenantAccessService tenantAccessService,
            CollegeRepository collegeRepository,
            EnquiryRepository enquiryRepository,
            DocumentRepository documentRepository,
            MessageRepository messageRepository,
            MessageFeedbackRepository feedbackRepository,
            TenantSubscriptionRepository subscriptionRepository,
            RolePermissionRepository rolePermissionRepository,
            AuditService auditService) {
        this.tenantAccessService = tenantAccessService;
        this.collegeRepository = collegeRepository;
        this.enquiryRepository = enquiryRepository;
        this.documentRepository = documentRepository;
        this.messageRepository = messageRepository;
        this.feedbackRepository = feedbackRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.rolePermissionRepository = rolePermissionRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public CollegeAnalyticsResponse getCollegeAnalytics(String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        List<EnquiryEntity> enquiries = enquiryRepository.findByCollegeId(college.getCollegeId());

        long openCount = enquiries.stream()
                .filter(e -> List.of("RECEIVED", "IN_REVIEW", "AWAITING_STUDENT").contains(e.getStatus()))
                .count();
        long resolvedCount = enquiries.stream()
                .filter(e -> List.of("RESPONDED", "CLOSED").contains(e.getStatus()))
                .count();

        Map<String, Long> statusCounts = enquiries.stream()
                .collect(Collectors.groupingBy(EnquiryEntity::getStatus, LinkedHashMap::new, Collectors.counting()));
        Map<String, Long> categoryCounts = enquiries.stream()
                .collect(Collectors.groupingBy(EnquiryEntity::getCategory, LinkedHashMap::new, Collectors.counting()));

        TreeMap<String, Long> dailyTrend = new TreeMap<>();
        for (EnquiryEntity enquiry : enquiries) {
            if (enquiry.getReceivedAt() != null) {
                String day = ISO_DAY.format(enquiry.getReceivedAt());
                dailyTrend.merge(day, 1L, Long::sum);
            }
        }

        long totalDocs = documentRepository.countByCollege_Id(college.getId());
        long indexedDocs = documentRepository.countByCollege_IdAndStatus(college.getId(), DocumentStatus.INDEXED);
        List<MessageEntity> messages = messageRepository.findByCollegeIdWithDetails(college.getId());
        long totalAi = messages.size();
        long abstainedAi = messages.stream().filter(MessageEntity::isAbstained).count();
        double abstentionRate = totalAi > 0 ? Math.round(((double) abstainedAi * 1000.0) / totalAi) / 10.0 : 0.0;
        long helpful = feedbackRepository.countByCollegeIdAndHelpful(college.getId(), true);
        long unhelpful = feedbackRepository.countByCollegeIdAndHelpful(college.getId(), false);

        Map<String, Long> questionCounts = new LinkedHashMap<>();
        for (MessageEntity msg : messages) {
            if (msg.getQuestion() != null && !msg.getQuestion().isBlank()) {
                String normalized = msg.getQuestion().trim();
                questionCounts.merge(normalized, 1L, Long::sum);
            }
        }
        List<FrequentQuestionItem> frequentQuestions = questionCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()))
                .limit(5)
                .map(entry -> new FrequentQuestionItem(entry.getKey(), entry.getValue()))
                .toList();

        return new CollegeAnalyticsResponse(
                college.getCollegeId(),
                college.getName(),
                enquiries.size(),
                openCount,
                resolvedCount,
                totalDocs,
                indexedDocs,
                totalAi,
                abstainedAi,
                abstentionRate,
                helpful,
                unhelpful,
                toCountList(statusCounts),
                toCountList(categoryCounts),
                dailyTrend.entrySet().stream().map(e -> new TrendPoint(e.getKey(), e.getValue())).toList(),
                frequentQuestions
        );
    }

    /**
     * Generates a college-scoped CSV export neutralized against spreadsheet formula injection (E-06).
     */
    @Transactional
    public String exportCollegeEnquiriesCsv(String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        List<EnquiryEntity> enquiries = enquiryRepository.findByCollegeId(college.getCollegeId());

        StringBuilder csv = new StringBuilder();
        csv.append("enquiryId,collegeId,studentName,studentEmail,category,status,question,receivedAt\r\n");
        for (EnquiryEntity e : enquiries) {
            csv.append(sanitizeCsvCell(e.getEnquiryId())).append(',')
                    .append(sanitizeCsvCell(e.getCollegeId())).append(',')
                    .append(sanitizeCsvCell(e.getStudentName())).append(',')
                    .append(sanitizeCsvCell(e.getStudentEmail())).append(',')
                    .append(sanitizeCsvCell(e.getCategory())).append(',')
                    .append(sanitizeCsvCell(e.getStatus())).append(',')
                    .append(sanitizeCsvCell(e.getQuestion())).append(',')
                    .append(sanitizeCsvCell(e.getReceivedAt() != null ? e.getReceivedAt().toString() : ""))
                    .append("\r\n");
        }

        auditService.recordCollegeEvent(
                college,
                principal,
                "ENQUIRIES_CSV_EXPORTED",
                "ENQUIRY_EXPORT",
                college.getCollegeId(),
                "Exported " + enquiries.size() + " enquiry row(s)"
        );
        return csv.toString();
    }

    /**
     * Neutralizes DDE/formula injection by prefixing cells beginning with =, +, -, @, TAB, CR, or LF
     * (either directly or after leading whitespace) with an apostrophe before RFC 4180 quoting.
     */
    public static String sanitizeCsvCell(String raw) {
        if (raw == null) {
            return "\"\"";
        }
        String value = raw.replace("\r", " ").replace("\n", " ");
        boolean dangerousRawPrefix = !value.isEmpty() && isDangerousCsvChar(value.charAt(0));
        String stripped = value.stripLeading();
        boolean dangerousTrimmedPrefix = !stripped.isEmpty() && isDangerousCsvChar(stripped.charAt(0));
        if (dangerousRawPrefix || dangerousTrimmedPrefix || raw.startsWith("\r") || raw.startsWith("\n")) {
            value = "'" + value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private static boolean isDangerousCsvChar(char c) {
        return c == '=' || c == '+' || c == '-' || c == '@' || c == '\t' || c == '\r' || c == '\n';
    }

    @Transactional(readOnly = true)
    public PlatformAnalyticsResponse getPlatformAnalytics() {
        List<College> colleges = collegeRepository.findAllByOrderByNameAsc();
        List<EnquiryEntity> allEnquiries = enquiryRepository.findAll();
        Map<Long, TenantSubscription> subsByCollegeId = subscriptionRepository.findAllWithPlanAndCollege().stream()
                .collect(Collectors.toMap(s -> s.getCollege().getId(), s -> s, (a, b) -> a));

        Map<String, Long> collegeStatusCounts = colleges.stream()
                .collect(Collectors.groupingBy(c -> c.getStatus().name(), LinkedHashMap::new, Collectors.counting()));
        Map<String, Long> enquiryStatusCounts = allEnquiries.stream()
                .collect(Collectors.groupingBy(EnquiryEntity::getStatus, LinkedHashMap::new, Collectors.counting()));

        List<TenantAnalyticsRow> rows = colleges.stream()
                .map(c -> {
                    TenantSubscription sub = subsByCollegeId.get(c.getId());
                    String planCode = sub != null ? sub.getPlan().getPlanCode() : "PRO";
                    return new TenantAnalyticsRow(
                            c.getCollegeId(),
                            c.getName(),
                            c.getStatus().name(),
                            planCode,
                            enquiryRepository.countByCollegeId(c.getCollegeId()),
                            documentRepository.countByCollege_Id(c.getId()),
                            messageRepository.countByCollege_Id(c.getId()),
                            documentRepository.sumFileSizeBytesByCollegeId(c.getId())
                    );
                })
                .toList();

        return new PlatformAnalyticsResponse(
                colleges.size(),
                allEnquiries.size(),
                documentRepository.count(),
                messageRepository.count(),
                messageRepository.countByAbstainedTrue(),
                toCountList(collegeStatusCounts),
                toCountList(enquiryStatusCounts),
                rows
        );
    }

    @Transactional(readOnly = true)
    public List<RolePermissionItem> listRolePermissions(String collegeSlug, UserPrincipal principal) {
        tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        return rolePermissionRepository.findAll().stream()
                .sorted(Comparator.comparing(RolePermission::getRoleName).thenComparing(RolePermission::getPermissionKey))
                .map(rp -> new RolePermissionItem(rp.getRoleName(), rp.getPermissionKey()))
                .toList();
    }

    private List<CountByKeyItem> toCountList(Map<String, Long> map) {
        return map.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()))
                .map(e -> new CountByKeyItem(e.getKey(), e.getValue()))
                .toList();
    }
}
