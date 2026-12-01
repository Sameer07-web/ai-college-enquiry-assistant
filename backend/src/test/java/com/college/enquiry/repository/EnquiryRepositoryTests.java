package com.college.enquiry.repository;

import com.college.enquiry.entity.EnquiryEntity;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Transactional
class EnquiryRepositoryTests {

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private EntityManager entityManager;

    @BeforeEach
    void cleanDatabase() {
        enquiryRepository.deleteAllInBatch();
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    @DisplayName("Should persist and retrieve an enquiry entity after EntityManager.clear() with all mappings intact")
    void shouldPersistAndRetrieveEnquiryAfterEntityManagerClear() {
        String uuid = UUID.randomUUID().toString();
        Instant receivedAt = Instant.parse("2026-11-30T10:15:30Z");
        EnquiryEntity entity = new EnquiryEntity(
                uuid,
                "mit-coe",
                "Pooja Patel",
                "pooja.patel@example.com",
                "ADMISSIONS",
                "What is the application deadline for M.Tech admissions?",
                "RECEIVED",
                receivedAt
        );

        EnquiryEntity saved = enquiryRepository.saveAndFlush(entity);
        Long generatedId = saved.getId();
        assertThat(generatedId).isNotNull();

        entityManager.clear();

        Optional<EnquiryEntity> retrieved = enquiryRepository.findByEnquiryIdAndCollegeId(uuid, "mit-coe");
        assertThat(retrieved).isPresent();

        EnquiryEntity reloaded = retrieved.get();
        assertThat(reloaded.getId()).isEqualTo(generatedId);
        assertThat(reloaded.getEnquiryId()).isEqualTo(uuid);
        assertThat(reloaded.getCollegeId()).isEqualTo("mit-coe");
        assertThat(reloaded.getStudentName()).isEqualTo("Pooja Patel");
        assertThat(reloaded.getStudentEmail()).isEqualTo("pooja.patel@example.com");
        assertThat(reloaded.getCategory()).isEqualTo("ADMISSIONS");
        assertThat(reloaded.getQuestion()).isEqualTo("What is the application deadline for M.Tech admissions?");
        assertThat(reloaded.getStatus()).isEqualTo("RECEIVED");
        assertThat(reloaded.getReceivedAt()).isEqualTo(receivedAt);
        assertThat(reloaded.getCreatedAt()).isNotNull();
        assertThat(reloaded.getUpdatedAt()).isNotNull();
    }

    @Test
    @DisplayName("Should update updatedAt timestamp when an enquiry entity is modified")
    void shouldUpdateTimestampOnEntityModification() throws InterruptedException {
        String uuid = UUID.randomUUID().toString();
        EnquiryEntity saved = enquiryRepository.saveAndFlush(new EnquiryEntity(
                uuid,
                "mit-coe",
                "Rohan Mehta",
                "rohan.mehta@example.com",
                "FEES",
                "Are installment plans available for semester tuition?",
                "RECEIVED",
                Instant.now()
        ));

        Instant initialCreatedAt = saved.getCreatedAt();
        Instant initialUpdatedAt = saved.getUpdatedAt();
        assertThat(initialCreatedAt).isNotNull();
        assertThat(initialUpdatedAt).isNotNull();

        Thread.sleep(20);
        entityManager.clear();

        EnquiryEntity managed = enquiryRepository.findByEnquiryIdAndCollegeId(uuid, "mit-coe").orElseThrow();
        managed.setStatus("ANSWERED");
        enquiryRepository.saveAndFlush(managed);
        entityManager.clear();

        EnquiryEntity reloaded = enquiryRepository.findByEnquiryIdAndCollegeId(uuid, "mit-coe").orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo("ANSWERED");
        assertThat(reloaded.getCreatedAt()).isEqualTo(initialCreatedAt);
        assertThat(reloaded.getUpdatedAt()).isAfter(initialUpdatedAt);
    }

    @Test
    @DisplayName("Should enforce unique constraint on enquiry_id UUID")
    void shouldEnforceUniqueEnquiryIdConstraint() {
        String duplicateUuid = UUID.randomUUID().toString();

        EnquiryEntity entity1 = new EnquiryEntity(
                duplicateUuid, "mit-coe", "Student One", "one@example.com",
                "GENERAL", "Question one text", "RECEIVED", Instant.now()
        );
        enquiryRepository.saveAndFlush(entity1);

        EnquiryEntity entity2 = new EnquiryEntity(
                duplicateUuid, "mit-coe", "Student Two", "two@example.com",
                "GENERAL", "Question two text", "RECEIVED", Instant.now()
        );

        assertThatThrownBy(() -> enquiryRepository.saveAndFlush(entity2))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @DisplayName("Should filter enquiries strictly by college tenant identifier")
    void shouldFilterEnquiriesByCollegeTenant() {
        String mitEnquiry1 = UUID.randomUUID().toString();
        String mitEnquiry2 = UUID.randomUUID().toString();
        String stanfordEnquiry = UUID.randomUUID().toString();

        enquiryRepository.saveAndFlush(new EnquiryEntity(
                mitEnquiry1, "mit-coe", "Student A", "a@example.com", "FEES", "Fees inquiry?", "RECEIVED", Instant.now()));
        enquiryRepository.saveAndFlush(new EnquiryEntity(
                mitEnquiry2, "mit-coe", "Student B", "b@example.com", "HOSTEL", "Hostel inquiry?", "RECEIVED", Instant.now()));
        enquiryRepository.saveAndFlush(new EnquiryEntity(
                stanfordEnquiry, "stanford-eng", "Student C", "c@example.com", "COURSES", "Courses inquiry?", "RECEIVED", Instant.now()));
        entityManager.clear();

        List<EnquiryEntity> mitRecords = enquiryRepository.findByCollegeId("mit-coe");
        assertThat(mitRecords).hasSize(2);
        assertThat(mitRecords).allMatch(e -> "mit-coe".equals(e.getCollegeId()));
        assertThat(enquiryRepository.countByCollegeId("mit-coe")).isEqualTo(2);

        List<EnquiryEntity> stanfordRecords = enquiryRepository.findByCollegeId("stanford-eng");
        assertThat(stanfordRecords).hasSize(1);
        assertThat(stanfordRecords).allMatch(e -> "stanford-eng".equals(e.getCollegeId()));
        assertThat(enquiryRepository.countByCollegeId("stanford-eng")).isEqualTo(1);

        assertThat(enquiryRepository.findByEnquiryIdAndCollegeId(mitEnquiry1, "stanford-eng")).isEmpty();
        assertThat(enquiryRepository.existsByEnquiryIdAndCollegeId(mitEnquiry1, "stanford-eng")).isFalse();

        assertThat(enquiryRepository.findByEnquiryIdAndCollegeId(mitEnquiry1, "mit-coe")).isPresent();
        assertThat(enquiryRepository.existsByEnquiryIdAndCollegeId(mitEnquiry1, "mit-coe")).isTrue();
    }
}
