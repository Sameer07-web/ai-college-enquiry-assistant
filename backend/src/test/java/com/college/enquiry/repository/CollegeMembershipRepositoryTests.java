package com.college.enquiry.repository;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Transactional
class CollegeMembershipRepositoryTests {

    @Autowired
    private CollegeMembershipRepository membershipRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private EntityManager entityManager;

    private User alice;
    private User bob;
    private College mit;
    private College stanford;

    @BeforeEach
    void setUp() {
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
        entityManager.flush();
        entityManager.clear();

        alice = userRepository.saveAndFlush(new User(
                UUID.randomUUID().toString(),
                "alice@example.com",
                "alice@example.com",
                "Alice Student",
                PlatformRole.USER,
                true
        ));
        bob = userRepository.saveAndFlush(new User(
                UUID.randomUUID().toString(),
                "bob@example.com",
                "bob@example.com",
                "Bob Admin",
                PlatformRole.USER,
                true
        ));
        mit = collegeRepository.saveAndFlush(
                new College("mit-coe", "MIT College of Engineering", CollegeStatus.ACTIVE));
        stanford = collegeRepository.saveAndFlush(
                new College("stanford-eng", "Stanford Engineering", CollegeStatus.ACTIVE));
    }

    @Test
    @DisplayName("Should persist memberships supporting multiple colleges per user, multiple users per college, and distinct roles")
    void shouldSupportMultiCollegeAndMultiUserMembershipsWithDistinctRoles() {
        membershipRepository.saveAndFlush(
                new CollegeMembership(alice, mit, MembershipRole.STUDENT, MembershipStatus.ACTIVE));
        membershipRepository.saveAndFlush(
                new CollegeMembership(alice, stanford, MembershipRole.COLLEGE_ADMIN, MembershipStatus.ACTIVE));
        membershipRepository.saveAndFlush(
                new CollegeMembership(bob, mit, MembershipRole.COLLEGE_ADMIN, MembershipStatus.ACTIVE));
        entityManager.clear();

        List<CollegeMembership> aliceMemberships = membershipRepository.findByUserId(alice.getId());
        assertThat(aliceMemberships).hasSize(2);
        assertThat(aliceMemberships)
                .anySatisfy(m -> {
                    assertThat(m.getCollege().getCollegeId()).isEqualTo("mit-coe");
                    assertThat(m.getRole()).isEqualTo(MembershipRole.STUDENT);
                })
                .anySatisfy(m -> {
                    assertThat(m.getCollege().getCollegeId()).isEqualTo("stanford-eng");
                    assertThat(m.getRole()).isEqualTo(MembershipRole.COLLEGE_ADMIN);
                });

        List<CollegeMembership> mitActiveMembers =
                membershipRepository.findByCollegeIdAndStatus(mit.getId(), MembershipStatus.ACTIVE);
        assertThat(mitActiveMembers).hasSize(2);

        assertThat(membershipRepository.existsByUserUuidAndCollegeSlugAndStatus(
                alice.getUserId(), "mit-coe", MembershipStatus.ACTIVE)).isTrue();
    }

    @Test
    @DisplayName("Should reject duplicate user-college membership constraint")
    void shouldRejectDuplicateMembership() {
        membershipRepository.saveAndFlush(
                new CollegeMembership(alice, mit, MembershipRole.STUDENT, MembershipStatus.ACTIVE));

        CollegeMembership duplicate = new CollegeMembership(
                alice, mit, MembershipRole.COLLEGE_ADMIN, MembershipStatus.ACTIVE);

        assertThatThrownBy(() -> membershipRepository.saveAndFlush(duplicate))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @DisplayName("Should enforce membership status transitions between ACTIVE, SUSPENDED, and REVOKED")
    void shouldSupportStatusTransitions() {
        CollegeMembership saved = membershipRepository.saveAndFlush(
                new CollegeMembership(alice, mit, MembershipRole.STUDENT, MembershipStatus.ACTIVE));
        entityManager.clear();

        CollegeMembership managed = membershipRepository.findByUserIdAndCollegeId(alice.getId(), mit.getId())
                .orElseThrow();
        managed.setStatus(MembershipStatus.SUSPENDED);
        membershipRepository.saveAndFlush(managed);
        entityManager.clear();

        assertThat(membershipRepository.existsByUserIdAndCollegeIdAndStatus(
                alice.getId(), mit.getId(), MembershipStatus.ACTIVE)).isFalse();
        assertThat(membershipRepository.findByUserIdAndStatus(alice.getId(), MembershipStatus.SUSPENDED))
                .hasSize(1);

        CollegeMembership suspended = membershipRepository.findById(saved.getId()).orElseThrow();
        suspended.setStatus(MembershipStatus.REVOKED);
        membershipRepository.saveAndFlush(suspended);
        entityManager.clear();

        CollegeMembership revoked = membershipRepository.findById(saved.getId()).orElseThrow();
        assertThat(revoked.getStatus()).isEqualTo(MembershipStatus.REVOKED);
    }

    @Test
    @DisplayName("Should enforce ON DELETE RESTRICT foreign keys and never cascade-delete users or colleges")
    void shouldEnforceForeignKeysAndRestrictDeletion() {
        CollegeMembership membership = membershipRepository.saveAndFlush(
                new CollegeMembership(alice, mit, MembershipRole.STUDENT, MembershipStatus.ACTIVE));
        entityManager.clear();

        // Deleting parent user while membership exists violates FK ON DELETE RESTRICT
        assertThatThrownBy(() -> {
            userRepository.deleteById(alice.getId());
            userRepository.flush();
        }).isInstanceOf(DataIntegrityViolationException.class);
        entityManager.clear();

        // Deleting parent college while membership exists violates FK ON DELETE RESTRICT
        assertThatThrownBy(() -> {
            collegeRepository.deleteById(mit.getId());
            collegeRepository.flush();
        }).isInstanceOf(DataIntegrityViolationException.class);
        entityManager.clear();

        // Deleting membership leaves both User and College intact
        membershipRepository.deleteById(membership.getId());
        membershipRepository.flush();
        entityManager.clear();

        assertThat(userRepository.findById(alice.getId())).isPresent();
        assertThat(collegeRepository.findById(mit.getId())).isPresent();
    }
}
