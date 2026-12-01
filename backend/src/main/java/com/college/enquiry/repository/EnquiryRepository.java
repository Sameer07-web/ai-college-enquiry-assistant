package com.college.enquiry.repository;

import com.college.enquiry.entity.EnquiryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA Repository for EnquiryEntity operations.
 * All custom query methods enforce {@code collegeId} scoping so callers cannot
 * accidentally bypass tenant boundaries at the query layer.
 */
@Repository
public interface EnquiryRepository extends JpaRepository<EnquiryEntity, Long> {

    /**
     * Finds all enquiries scoped to a specific college tenant.
     */
    List<EnquiryEntity> findByCollegeId(String collegeId);

    /**
     * Finds an enquiry scoped to a specific college tenant.
     */
    Optional<EnquiryEntity> findByEnquiryIdAndCollegeId(String enquiryId, String collegeId);

    /**
     * Checks if an enquiry exists for a given external UUID within a college tenant.
     */
    boolean existsByEnquiryIdAndCollegeId(String enquiryId, String collegeId);

    /**
     * Counts total enquiries for a given college tenant.
     */
    long countByCollegeId(String collegeId);
}
