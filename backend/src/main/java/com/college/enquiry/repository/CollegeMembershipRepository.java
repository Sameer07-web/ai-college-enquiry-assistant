package com.college.enquiry.repository;

import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA repository for {@link CollegeMembership} records.
 */
@Repository
public interface CollegeMembershipRepository extends JpaRepository<CollegeMembership, Long> {

    Optional<CollegeMembership> findByUserIdAndCollegeId(Long userId, Long collegeId);

    @Query("""
            SELECT m FROM CollegeMembership m
            JOIN FETCH m.user u
            JOIN FETCH m.college c
            WHERE u.userId = :userUuid AND c.collegeId = :collegeSlug
            """)
    Optional<CollegeMembership> findByUserUuidAndCollegeSlug(
            @Param("userUuid") String userUuid,
            @Param("collegeSlug") String collegeSlug);

    @Query("""
            SELECT m FROM CollegeMembership m
            JOIN FETCH m.college
            WHERE m.user.id = :userId
            """)
    List<CollegeMembership> findByUserId(@Param("userId") Long userId);

    @Query("""
            SELECT m FROM CollegeMembership m
            JOIN FETCH m.college
            WHERE m.user.id = :userId AND m.status = :status
            """)
    List<CollegeMembership> findByUserIdAndStatus(
            @Param("userId") Long userId,
            @Param("status") MembershipStatus status);

    @Query("""
            SELECT m FROM CollegeMembership m
            JOIN FETCH m.user
            JOIN FETCH m.college
            WHERE m.college.id = :collegeId AND m.status = :status
            ORDER BY m.id ASC
            """)
    List<CollegeMembership> findByCollegeIdAndStatus(
            @Param("collegeId") Long collegeId,
            @Param("status") MembershipStatus status);

    @Query("""
            SELECT m FROM CollegeMembership m
            JOIN FETCH m.user
            JOIN FETCH m.college
            WHERE m.college.id = :collegeId
            ORDER BY m.id ASC
            """)
    List<CollegeMembership> findByCollegeId(@Param("collegeId") Long collegeId);

    boolean existsByUserIdAndCollegeIdAndStatus(
            Long userId,
            Long collegeId,
            MembershipStatus status);

    @Query("""
            SELECT COUNT(m) > 0 FROM CollegeMembership m
            WHERE m.user.userId = :userUuid
              AND m.college.collegeId = :collegeSlug
              AND m.status = :status
            """)
    boolean existsByUserUuidAndCollegeSlugAndStatus(
            @Param("userUuid") String userUuid,
            @Param("collegeSlug") String collegeSlug,
            @Param("status") MembershipStatus status);

    long countByCollege_IdAndRoleInAndStatus(
            Long collegeId,
            List<MembershipRole> roles,
            MembershipStatus status);
}
