package com.college.enquiry.service;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.tenant.CollegeTenant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Persistence service for {@link CollegeMembership} relationships.
 */
@Service
public class CollegeMembershipService {

    private final CollegeMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final CollegeRepository collegeRepository;
    private final SessionManagementService sessionManagementService;
    private final TenantGovernanceService tenantGovernanceService;

    public CollegeMembershipService(
            CollegeMembershipRepository membershipRepository,
            UserRepository userRepository,
            CollegeRepository collegeRepository,
            SessionManagementService sessionManagementService,
            TenantGovernanceService tenantGovernanceService) {
        this.membershipRepository = membershipRepository;
        this.userRepository = userRepository;
        this.collegeRepository = collegeRepository;
        this.sessionManagementService = sessionManagementService;
        this.tenantGovernanceService = tenantGovernanceService;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CollegeMembership assignMembership(String userUuid, String collegeSlug, MembershipRole role) {
        String normalizedUserUuid = requireValidUserUuid(userUuid);
        if (role == null) {
            throw new IllegalArgumentException("Membership role is required");
        }
        String normalizedCollegeId = CollegeTenant.requireValid(collegeSlug);

        User user = userRepository.findByUserId(normalizedUserUuid)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + normalizedUserUuid));
        College college = collegeRepository.findByCollegeId(normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "College not found with identifier: " + normalizedCollegeId));

        if (membershipRepository.findByUserIdAndCollegeId(user.getId(), college.getId()).isPresent()) {
            throw new DuplicateResourceException(
                    "User already holds a membership for college: " + normalizedCollegeId);
        }

        if (role == MembershipRole.COLLEGE_STAFF || role == MembershipRole.COLLEGE_ADMIN) {
            tenantGovernanceService.enforceStaffMemberQuota(college);
        }

        CollegeMembership membership = new CollegeMembership(
                user, college, role, MembershipStatus.ACTIVE);
        return membershipRepository.save(membership);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CollegeMembership updateMembershipStatus(
            String userUuid, String collegeSlug, MembershipStatus status) {
        String normalizedUserUuid = requireValidUserUuid(userUuid);
        if (status == null) {
            throw new IllegalArgumentException("Membership status is required");
        }
        String normalizedCollegeId = CollegeTenant.requireValid(collegeSlug);
        CollegeMembership membership = membershipRepository
                .findByUserUuidAndCollegeSlug(normalizedUserUuid, normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Membership not found for user and college: " + normalizedCollegeId));

        if (membership.getStatus() != MembershipStatus.ACTIVE
                && status == MembershipStatus.ACTIVE
                && (membership.getRole() == MembershipRole.COLLEGE_STAFF
                || membership.getRole() == MembershipRole.COLLEGE_ADMIN)) {
            tenantGovernanceService.enforceStaffMemberQuota(membership.getCollege());
        }

        membership.setStatus(status);
        CollegeMembership saved = membershipRepository.save(membership);
        if (status == MembershipStatus.SUSPENDED || status == MembershipStatus.REVOKED) {
            sessionManagementService.revokeAllSessionsForUser(saved.getUser().getEmailNormalized());
        }
        return saved;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CollegeMembership updateMembershipRole(
            String userUuid, String collegeSlug, MembershipRole role) {
        String normalizedUserUuid = requireValidUserUuid(userUuid);
        if (role == null) {
            throw new IllegalArgumentException("Membership role is required");
        }
        String normalizedCollegeId = CollegeTenant.requireValid(collegeSlug);
        CollegeMembership membership = membershipRepository
                .findByUserUuidAndCollegeSlug(normalizedUserUuid, normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Membership not found for user and college: " + normalizedCollegeId));

        membership.setRole(role);
        CollegeMembership saved = membershipRepository.save(membership);
        sessionManagementService.revokeAllSessionsForUser(saved.getUser().getEmailNormalized());
        return saved;
    }

    @Transactional(readOnly = true)
    public List<CollegeMembership> getActiveMembershipsForUser(String userUuid) {
        String normalizedUserUuid = requireValidUserUuid(userUuid);
        User user = userRepository.findByUserId(normalizedUserUuid)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + normalizedUserUuid));
        return membershipRepository.findByUserIdAndStatus(user.getId(), MembershipStatus.ACTIVE);
    }

    private static String requireValidUserUuid(String userUuid) {
        if (userUuid == null || userUuid.isBlank()) {
            throw new IllegalArgumentException("User ID is required");
        }
        return userUuid.trim();
    }

    @Transactional(readOnly = true)
    public List<CollegeMembership> getActiveMembersForCollege(String collegeSlug) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeSlug);
        College college = collegeRepository.findByCollegeId(normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "College not found with identifier: " + normalizedCollegeId));
        return membershipRepository.findByCollegeIdAndStatus(college.getId(), MembershipStatus.ACTIVE);
    }

    @Transactional(readOnly = true)
    public boolean hasActiveMembership(String userUuid, String collegeSlug) {
        if (userUuid == null || userUuid.isBlank()) {
            return false;
        }
        String normalizedCollegeId = CollegeTenant.requireValid(collegeSlug);
        return membershipRepository.findByUserUuidAndCollegeSlug(userUuid.trim(), normalizedCollegeId)
                .map(membership -> membership.getStatus() == MembershipStatus.ACTIVE
                        && membership.getUser().isEnabled()
                        && membership.getCollege().getStatus() == CollegeStatus.ACTIVE)
                .orElse(false);
    }
}
