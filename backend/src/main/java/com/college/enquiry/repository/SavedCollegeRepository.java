package com.college.enquiry.repository;

import com.college.enquiry.entity.SavedCollege;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SavedCollegeRepository extends JpaRepository<SavedCollege, Long> {

    @Query("""
            SELECT sc FROM SavedCollege sc
            JOIN FETCH sc.college c
            WHERE sc.user.id = :userId
              AND c.status = com.college.enquiry.entity.CollegeStatus.ACTIVE
            ORDER BY sc.createdAt DESC
            """)
    List<SavedCollege> findActiveByUserId(@Param("userId") Long userId);

    Optional<SavedCollege> findByUser_IdAndCollege_Id(Long userId, Long collegeId);

    long countByUser_Id(Long userId);

    void deleteByUser_IdAndCollege_Id(Long userId, Long collegeId);
}
