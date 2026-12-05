package com.college.enquiry.repository;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA repository for {@link College} tenant records.
 */
@Repository
public interface CollegeRepository extends JpaRepository<College, Long> {

    Optional<College> findByCollegeId(String collegeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM College c WHERE c.id = :id")
    Optional<College> findByIdForUpdate(@Param("id") Long id);

    boolean existsByCollegeId(String collegeId);

    List<College> findByStatusOrderByNameAsc(CollegeStatus status);

    List<College> findAllByOrderByNameAsc();

    long countByStatus(CollegeStatus status);

    default List<College> findActiveColleges() {
        return findByStatusOrderByNameAsc(CollegeStatus.ACTIVE);
    }
}
