package com.college.enquiry.repository;

import com.college.enquiry.entity.PublicCollegeSource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PublicCollegeSourceRepository extends JpaRepository<PublicCollegeSource, Long> {

    List<PublicCollegeSource> findByPublicCollegeId(Long publicCollegeFkId);

    Optional<PublicCollegeSource> findByPublicCollegeIdAndSourceUrlHash(
            Long publicCollegeFkId,
            String sourceUrlHash
    );
}
