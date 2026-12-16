package com.college.enquiry.repository;

import com.college.enquiry.entity.CollegeFee;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CollegeFeeRepository extends JpaRepository<CollegeFee, Long> {

    List<CollegeFee> findByCollegeId(Long collegeFkId);

    Optional<CollegeFee> findByCollegeIdAndCourseIdAndAcademicYear(
            Long collegeFkId,
            Long courseFkId,
            String academicYear
    );
}
