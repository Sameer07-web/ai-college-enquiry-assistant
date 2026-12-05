package com.college.enquiry.repository;

import com.college.enquiry.entity.EnquiryEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA Repository for EnquiryEntity operations.
 * All custom query methods enforce {@code collegeId} or {@code user_fk_id} scoping
 * so callers cannot accidentally bypass tenant or ownership boundaries at the query layer.
 */
@Repository
public interface EnquiryRepository extends JpaRepository<EnquiryEntity, Long> {

    /**
     * Finds all enquiries scoped to a specific college tenant.
     */
    List<EnquiryEntity> findByCollegeId(String collegeId);

    /**
     * Paginated, filtered college-scoped enquiry search (E-01).
     */
    @Query(
            value = """
                    SELECT e FROM EnquiryEntity e
                    LEFT JOIN FETCH e.assignedToUser
                    WHERE e.collegeId = :collegeId
                      AND (:status IS NULL OR e.status = :status)
                      AND (:category IS NULL OR e.category = :category)
                      AND (:assignedUserId IS NULL OR e.assignedToUser.userId = :assignedUserId)
                      AND (:unassignedOnly = FALSE OR e.assignedToUser IS NULL)
                      AND (
                            :search IS NULL
                            OR LOWER(e.enquiryId) LIKE LOWER(CONCAT('%', :search, '%'))
                            OR LOWER(e.studentName) LIKE LOWER(CONCAT('%', :search, '%'))
                            OR LOWER(e.studentEmail) LIKE LOWER(CONCAT('%', :search, '%'))
                            OR LOWER(e.question) LIKE LOWER(CONCAT('%', :search, '%'))
                          )
                    ORDER BY e.receivedAt DESC
                    """,
            countQuery = """
                    SELECT COUNT(e) FROM EnquiryEntity e
                    WHERE e.collegeId = :collegeId
                      AND (:status IS NULL OR e.status = :status)
                      AND (:category IS NULL OR e.category = :category)
                      AND (:assignedUserId IS NULL OR e.assignedToUser.userId = :assignedUserId)
                      AND (:unassignedOnly = FALSE OR e.assignedToUser IS NULL)
                      AND (
                            :search IS NULL
                            OR LOWER(e.enquiryId) LIKE LOWER(CONCAT('%', :search, '%'))
                            OR LOWER(e.studentName) LIKE LOWER(CONCAT('%', :search, '%'))
                            OR LOWER(e.studentEmail) LIKE LOWER(CONCAT('%', :search, '%'))
                            OR LOWER(e.question) LIKE LOWER(CONCAT('%', :search, '%'))
                          )
                    """
    )
    Page<EnquiryEntity> searchCollegeEnquiries(
            @Param("collegeId") String collegeId,
            @Param("status") String status,
            @Param("category") String category,
            @Param("assignedUserId") String assignedUserId,
            @Param("unassignedOnly") boolean unassignedOnly,
            @Param("search") String search,
            Pageable pageable);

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

    long countByCollegeIdAndStatusIn(String collegeId, List<String> statuses);

    long countByCollegeIdAndAssignedToUserIsNull(String collegeId);

    /**
     * Finds all enquiries owned by an authenticated student user across colleges.
     */
    List<EnquiryEntity> findByUser_IdOrderByReceivedAtDesc(Long userId);

    /**
     * Finds a single enquiry owned by an authenticated student user.
     */
    Optional<EnquiryEntity> findByEnquiryIdAndUser_Id(String enquiryId, Long userId);
}
