package com.college.enquiry.service;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class TenantPersistenceServiceTests {

    @Autowired
    private UserService userService;

    @Autowired
    private CollegeService collegeService;

    @Autowired
    private CollegeMembershipService membershipService;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private CollegeMembershipRepository membershipRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private UserRepository userRepository;

    @BeforeEach
    void cleanDatabase() {
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
    }

    @AfterEach
    void tearDownDatabase() {
        cleanDatabase();
    }

    @Test
    @DisplayName("UserService should normalize emails and reject case-insensitive duplicates")
    void userServiceShouldNormalizeAndPreventDuplicateEmails() {
        User created = userService.createUser("  Priya.Nair@College.EDU ", "Priya Nair", PlatformRole.USER);

        assertThat(created.getId()).isNotNull();
        assertThat(created.getUserId()).isNotBlank();
        assertThat(created.getEmail()).isEqualTo("Priya.Nair@College.EDU");
        assertThat(created.getEmailNormalized()).isEqualTo("priya.nair@college.edu");

        assertThatThrownBy(() -> userService.createUser("priya.nair@college.edu", "Duplicate Priya", PlatformRole.USER))
                .isInstanceOf(DuplicateResourceException.class);

        User found = userService.getByEmail("  PRIYA.NAIR@COLLEGE.EDU ");
        assertThat(found.getUserId()).isEqualTo(created.getUserId());
    }

    @Test
    @DisplayName("CollegeService should normalize slugs, reject duplicates, and update active status")
    void collegeServiceShouldManageColleges() {
        College created = collegeService.createCollege("  MIT-COE ", "MIT College of Engineering");
        assertThat(created.getCollegeId()).isEqualTo("mit-coe");
        assertThat(created.getStatus()).isEqualTo(CollegeStatus.ACTIVE);

        assertThatThrownBy(() -> collegeService.createCollege("mit-coe", "Duplicate College"))
                .isInstanceOf(DuplicateResourceException.class);

        collegeService.updateStatus("mit-coe", CollegeStatus.INACTIVE);
        assertThat(collegeService.getActiveColleges()).isEmpty();
    }

    @Test
    @DisplayName("CollegeMembershipService should enforce unique memberships and reflect status transitions")
    void membershipServiceShouldManageRolesAndStatuses() {
        User user = userService.createUser("student@example.com", "Rahul Verma", PlatformRole.USER);
        collegeService.createCollege("mit-coe", "MIT College of Engineering");
        collegeService.createCollege("stanford-eng", "Stanford Engineering");

        CollegeMembership mitMembership = membershipService.assignMembership(
                user.getUserId(), "MIT-COE", MembershipRole.STUDENT);
        membershipService.assignMembership(user.getUserId(), "stanford-eng", MembershipRole.COLLEGE_ADMIN);

        assertThat(mitMembership.getStatus()).isEqualTo(MembershipStatus.ACTIVE);
        assertThat(membershipService.hasActiveMembership(user.getUserId(), "mit-coe")).isTrue();
        assertThat(membershipService.getActiveMembershipsForUser(user.getUserId())).hasSize(2);
        assertThat(membershipService.getActiveMembersForCollege("mit-coe")).hasSize(1);

        assertThatThrownBy(() -> membershipService.assignMembership(
                user.getUserId(), "mit-coe", MembershipRole.COLLEGE_ADMIN))
                .isInstanceOf(DuplicateResourceException.class);

        membershipService.updateMembershipStatus(user.getUserId(), "mit-coe", MembershipStatus.REVOKED);
        assertThat(membershipService.hasActiveMembership(user.getUserId(), "mit-coe")).isFalse();
        assertThat(membershipService.getActiveMembershipsForUser(user.getUserId())).hasSize(1);

        membershipService.updateMembershipRole(user.getUserId(), "stanford-eng", MembershipRole.STUDENT);
        CollegeMembership updated = membershipService.getActiveMembershipsForUser(user.getUserId()).getFirst();
        assertThat(updated.getRole()).isEqualTo(MembershipRole.STUDENT);
    }

    @Test
    @DisplayName("CollegeMembershipService should reject null or blank userUuid without NullPointerException")
    void membershipServiceShouldValidateUserUuidInputs() {
        assertThatThrownBy(() -> membershipService.updateMembershipStatus(null, "mit-coe", MembershipStatus.REVOKED))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("User ID is required");
        assertThatThrownBy(() -> membershipService.updateMembershipStatus("   ", "mit-coe", MembershipStatus.REVOKED))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("User ID is required");

        assertThatThrownBy(() -> membershipService.updateMembershipRole(null, "mit-coe", MembershipRole.STUDENT))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("User ID is required");
        assertThatThrownBy(() -> membershipService.updateMembershipRole("", "mit-coe", MembershipRole.STUDENT))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("User ID is required");

        assertThatThrownBy(() -> membershipService.getActiveMembershipsForUser(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("User ID is required");
        assertThatThrownBy(() -> membershipService.getActiveMembershipsForUser("   "))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("User ID is required");
    }
}
