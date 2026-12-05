package com.college.enquiry.repository;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import jakarta.persistence.EntityManager;
import jakarta.validation.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Transactional
class CollegeRepositoryTests {

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private CollegeMembershipRepository membershipRepository;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EntityManager entityManager;

    @BeforeEach
    void cleanDatabase() {
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    @DisplayName("Should persist College with slug, status, and timestamps")
    void shouldPersistCollege() {
        College saved = collegeRepository.saveAndFlush(
                new College("mit-coe", "MIT College of Engineering", CollegeStatus.ACTIVE));
        entityManager.clear();

        College reloaded = collegeRepository.findByCollegeId("mit-coe").orElseThrow();
        assertThat(reloaded.getId()).isEqualTo(saved.getId());
        assertThat(reloaded.getCollegeId()).isEqualTo("mit-coe");
        assertThat(reloaded.getName()).isEqualTo("MIT College of Engineering");
        assertThat(reloaded.getStatus()).isEqualTo(CollegeStatus.ACTIVE);
        assertThat(reloaded.getCreatedAt()).isNotNull();
        assertThat(reloaded.getUpdatedAt()).isNotNull();
        assertThat(collegeRepository.existsByCollegeId("mit-coe")).isTrue();
    }

    @Test
    @DisplayName("Should enforce unique college_id slug and reject invalid slug pattern")
    void shouldEnforceUniqueAndValidCollegeSlug() {
        collegeRepository.saveAndFlush(
                new College("stanford-eng", "Stanford Engineering", CollegeStatus.ACTIVE));

        College duplicate = new College("stanford-eng", "Duplicate Name", CollegeStatus.ACTIVE);
        assertThatThrownBy(() -> collegeRepository.saveAndFlush(duplicate))
                .isInstanceOf(DataIntegrityViolationException.class);

        College invalidSlug = new College("INVALID_SLUG", "Bad Slug College", CollegeStatus.ACTIVE);
        assertThatThrownBy(() -> collegeRepository.saveAndFlush(invalidSlug))
                .isInstanceOf(ConstraintViolationException.class);
    }

    @Test
    @DisplayName("Should return only ACTIVE colleges ordered by name")
    void shouldReturnActiveCollegesOnly() {
        collegeRepository.saveAndFlush(
                new College("zeta-inst", "Zeta Institute", CollegeStatus.ACTIVE));
        collegeRepository.saveAndFlush(
                new College("alpha-univ", "Alpha University", CollegeStatus.ACTIVE));
        collegeRepository.saveAndFlush(
                new College("archived-col", "Archived College", CollegeStatus.INACTIVE));
        entityManager.clear();

        List<College> activeColleges = collegeRepository.findActiveColleges();
        assertThat(activeColleges)
                .extracting(College::getCollegeId)
                .containsExactly("alpha-univ", "zeta-inst");
    }
}
