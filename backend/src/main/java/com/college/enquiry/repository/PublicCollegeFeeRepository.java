package com.college.enquiry.repository;

import com.college.enquiry.entity.FeeCategory;
import com.college.enquiry.entity.PublicCollegeFee;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PublicCollegeFeeRepository extends JpaRepository<PublicCollegeFee, Long> {

    List<PublicCollegeFee> findByPublicCollegeId(Long publicCollegeFkId);

    Optional<PublicCollegeFee> findByPublicCollegeIdAndCourseIdAndAcademicYearAndFeeCategory(
            Long publicCollegeFkId,
            Long courseFkId,
            String academicYear,
            FeeCategory feeCategory
    );
}
