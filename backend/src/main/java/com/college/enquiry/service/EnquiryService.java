package com.college.enquiry.service;

import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.entity.EnquiryEntity;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.tenant.CollegeTenant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Service managing college enquiries with durable database persistence.
 * Enforces {@code collegeId} normalization, validation, and tenant-scoped repository queries.
 *
 * <p><strong>Phase 2 Security Note:</strong> {@code collegeId} is currently supplied by the
 * client as requested tenant context; server-side authentication and tenant membership
 * verification will be enforced in Phase 3+.
 */
@Service
public class EnquiryService {

    private static final Logger log = LoggerFactory.getLogger(EnquiryService.class);

    private final EnquiryRepository enquiryRepository;

    public EnquiryService(EnquiryRepository enquiryRepository) {
        this.enquiryRepository = enquiryRepository;
    }

    /**
     * Submits and durably persists a prospective student enquiry.
     *
     * @param request the validated enquiry request
     * @return EnquiryResponse confirmation
     */
    @Transactional
    public EnquiryResponse submitEnquiry(EnquiryRequest request) {
        String normalizedCollegeId = CollegeTenant.requireValid(request.getCollegeId());
        String enquiryId = UUID.randomUUID().toString();

        EnquiryEntity entity = new EnquiryEntity(
                enquiryId,
                normalizedCollegeId,
                request.getStudentName(),
                request.getStudentEmail(),
                request.getCategory().toUpperCase(),
                request.getQuestion(),
                "RECEIVED",
                Instant.now()
        );

        EnquiryEntity savedEntity = enquiryRepository.save(entity);
        log.info("Enquiry persisted successfully: id={}, collegeId={}, category={}",
                savedEntity.getEnquiryId(), savedEntity.getCollegeId(), savedEntity.getCategory());

        return mapToResponse(savedEntity);
    }

    /**
     * Retrieves an enquiry by its external UUID scoped to the target college identifier.
     * Returns {@link ResourceNotFoundException} both when the enquiry does not exist and when
     * it belongs to a different college so cross-tenant existence is never disclosed.
     *
     * @param enquiryId the enquiry UUID
     * @param collegeId requested college identifier
     * @return EnquiryResponse
     * @throws ResourceNotFoundException if enquiry does not exist within the college scope
     */
    @Transactional(readOnly = true)
    public EnquiryResponse getEnquiryById(String enquiryId, String collegeId) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        return enquiryRepository.findByEnquiryIdAndCollegeId(enquiryId, normalizedCollegeId)
                .map(this::mapToResponse)
                .orElseThrow(() -> {
                    log.warn("Enquiry lookup failed - resource not found in college scope: id={}, collegeId={}",
                            enquiryId, normalizedCollegeId);
                    return new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId);
                });
    }

    /**
     * Retrieves all enquiries scoped to a specific college tenant.
     *
     * @param collegeId target college identifier
     * @return List of EnquiryResponse objects
     */
    @Transactional(readOnly = true)
    public List<EnquiryResponse> getEnquiriesByCollege(String collegeId) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        return enquiryRepository.findByCollegeId(normalizedCollegeId)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    private EnquiryResponse mapToResponse(EnquiryEntity entity) {
        return new EnquiryResponse(
                entity.getEnquiryId(),
                entity.getCollegeId(),
                entity.getStudentName(),
                entity.getStudentEmail(),
                entity.getCategory(),
                entity.getQuestion(),
                entity.getStatus(),
                entity.getReceivedAt()
        );
    }
}
