package com.college.enquiry.repository;

import com.college.enquiry.entity.PublicCollegeProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PublicCollegeProfileRepository extends JpaRepository<PublicCollegeProfile, Long> {

    Optional<PublicCollegeProfile> findByPublicCollegeId(Long publicCollegeFkId);
}
