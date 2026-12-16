package com.college.enquiry.repository;

import com.college.enquiry.entity.PublicCollegeCourse;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PublicCollegeCourseRepository extends JpaRepository<PublicCollegeCourse, Long> {

    List<PublicCollegeCourse> findByPublicCollegeId(Long publicCollegeFkId);

    Optional<PublicCollegeCourse> findByPublicCollegeIdAndDegreeIgnoreCaseAndCourseNameIgnoreCase(
            Long publicCollegeFkId,
            String degree,
            String courseName
    );
}
