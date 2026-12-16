package com.college.enquiry.repository;

import com.college.enquiry.entity.CollegeProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CollegeProfileRepository extends JpaRepository<CollegeProfile, Long> {

    Optional<CollegeProfile> findByCollegeId(Long collegeFkId);

    boolean existsByCollegeId(Long collegeFkId);
}
