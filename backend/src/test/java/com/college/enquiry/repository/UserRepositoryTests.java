package com.college.enquiry.repository;

import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.validation.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Transactional
class UserRepositoryTests {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeMembershipRepository membershipRepository;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private CollegeRepository collegeRepository;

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
    @DisplayName("Should persist and retrieve User with nullable passwordHash and audit timestamps")
    void shouldPersistAndRetrieveUser() {
        String uuid = UUID.randomUUID().toString();
        User user = new User(
                uuid,
                "Ananya.Sharma@example.com",
                "ananya.sharma@example.com",
                "Ananya Sharma",
                PlatformRole.USER,
                true
        );

        User saved = userRepository.saveAndFlush(user);
        entityManager.clear();

        Optional<User> byEmail = userRepository.findByEmailNormalized("ananya.sharma@example.com");
        assertThat(byEmail).isPresent();
        User reloaded = byEmail.get();
        assertThat(reloaded.getId()).isEqualTo(saved.getId());
        assertThat(reloaded.getUserId()).isEqualTo(uuid);
        assertThat(reloaded.getEmail()).isEqualTo("Ananya.Sharma@example.com");
        assertThat(reloaded.getEmailNormalized()).isEqualTo("ananya.sharma@example.com");
        assertThat(reloaded.getFullName()).isEqualTo("Ananya Sharma");
        assertThat(reloaded.getPasswordHash()).isNull();
        assertThat(reloaded.getPlatformRole()).isEqualTo(PlatformRole.USER);
        assertThat(reloaded.isEnabled()).isTrue();
        assertThat(reloaded.getCreatedAt()).isNotNull();
        assertThat(reloaded.getUpdatedAt()).isNotNull();
        assertThat(userRepository.existsByEmailNormalized("ananya.sharma@example.com")).isTrue();
        assertThat(userRepository.findByUserId(uuid)).isPresent();
    }

    @Test
    @DisplayName("Should enforce unique constraint on user_id UUID")
    void shouldRejectDuplicateUserUuid() {
        String duplicateUuid = UUID.randomUUID().toString();
        userRepository.saveAndFlush(new User(
                duplicateUuid, "first@example.com", "first@example.com", "First User", PlatformRole.USER, true));

        User second = new User(
                duplicateUuid, "second@example.com", "second@example.com", "Second User", PlatformRole.USER, true);

        assertThatThrownBy(() -> userRepository.saveAndFlush(second))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @DisplayName("Should enforce unique constraint on normalized email")
    void shouldRejectDuplicateNormalizedEmail() {
        userRepository.saveAndFlush(new User(
                UUID.randomUUID().toString(),
                "Admin@College.edu",
                "admin@college.edu",
                "First Admin",
                PlatformRole.PLATFORM_ADMIN,
                true
        ));

        User duplicate = new User(
                UUID.randomUUID().toString(),
                "ADMIN@college.edu",
                "admin@college.edu",
                "Second Admin",
                PlatformRole.USER,
                true
        );

        assertThatThrownBy(() -> userRepository.saveAndFlush(duplicate))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @DisplayName("Should reject null platform role and invalid PlatformRole enum values")
    void shouldRejectInvalidPlatformRole() {
        User nullRoleUser = new User(
                UUID.randomUUID().toString(),
                "user@example.com",
                "user@example.com",
                "Test User",
                PlatformRole.USER,
                true
        );
        nullRoleUser.setPlatformRole(null);

        assertThatThrownBy(() -> userRepository.saveAndFlush(nullRoleUser))
                .isInstanceOf(ConstraintViolationException.class);

        assertThatThrownBy(() -> PlatformRole.valueOf("SUPER_USER"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
