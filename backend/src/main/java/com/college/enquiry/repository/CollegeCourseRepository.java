package com.college.enquiry.repository;

import com.college.enquiry.entity.CollegeCourse;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CollegeCourseRepository extends JpaRepository<CollegeCourse, Long> {

    List<CollegeCourse> findByCollegeId(Long collegeFkId);

    Optional<CollegeCourse> findByCollegeIdAndDegreeIgnoreCaseAndCourseNameIgnoreCase(
            Long collegeFkId,
            String degree,
            String courseName
    );
}
