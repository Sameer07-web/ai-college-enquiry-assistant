package com.college.enquiry.tenant;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.Set;

/**
 * Central server-side tenant resolution and membership authorization service.
 * Resolves public college slugs to immutable {@link College#getId()} primary keys and
 * verifies active institutional memberships without trusting client-supplied headers alone.
 */
@Service
public class TenantAccessService {

    private static final Set<MembershipRole> STAFF_OR_ADMIN_ROLES =
            EnumSet.of(MembershipRole.COLLEGE_STAFF, MembershipRole.COLLEGE_ADMIN);

    private final CollegeRepository collegeRepository;
    private final CollegeMembershipRepository membershipRepository;

    public TenantAccessService(
            CollegeRepository collegeRepository,
            CollegeMembershipRepository membershipRepository) {
        this.collegeRepository = collegeRepository;
        this.membershipRepository = membershipRepository;
    }

    /**
     * Resolves a college slug to an existing ACTIVE {@link College}.
     */
    @Transactional(readOnly = true)
    public College requireActiveCollege(String collegeSlug) {
        String normalizedSlug = CollegeTenant.requireValid(collegeSlug);
        College college = collegeRepository.findByCollegeId(normalizedSlug)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "College not found with identifier: " + normalizedSlug));
        if (college.getStatus() != CollegeStatus.ACTIVE) {
            throw new AccessDeniedException("College tenant is not active");
        }
        return college;
    }

    /**
     * Verifies that the authenticated principal holds an ACTIVE {@link CollegeMembership}
     * with one of the allowed institutional roles for the resolved active college.
     */
    @Transactional(readOnly = true)
    public CollegeMembership requireCollegeMembership(
            UserPrincipal principal,
            String collegeSlug,
            Set<MembershipRole> allowedRoles) {
        if (principal == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        College college = requireActiveCollege(collegeSlug);
        CollegeMembership membership = membershipRepository
                .findByUserIdAndCollegeId(principal.getId(), college.getId())
                .orElseThrow(() -> new AccessDeniedException(
                        "User does not hold a membership for this college"));

        if (membership.getUser() != null && !membership.getUser().isEnabled()) {
            throw new AccessDeniedException("User account is disabled");
        }
        if (membership.getStatus() != MembershipStatus.ACTIVE) {
            throw new AccessDeniedException("College membership is not active");
        }
        if (!allowedRoles.contains(membership.getRole())) {
            throw new AccessDeniedException("Insufficient college role for this operation");
        }
        return membership;
    }

    @Transactional(readOnly = true)
    public College requireStaffOrAdminAccess(UserPrincipal principal, String collegeSlug) {
        return requireCollegeMembership(principal, collegeSlug, STAFF_OR_ADMIN_ROLES).getCollege();
    }

    @Transactional(readOnly = true)
    public College requireCollegeAdminAccess(UserPrincipal principal, String collegeSlug) {
        return requireCollegeMembership(
                principal, collegeSlug, EnumSet.of(MembershipRole.COLLEGE_ADMIN)).getCollege();
    }
}
