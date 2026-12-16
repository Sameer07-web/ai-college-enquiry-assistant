package com.college.enquiry.repository;

import com.college.enquiry.entity.PublicCollege;
import com.college.enquiry.entity.PublicCollegeStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PublicCollegeRepository extends JpaRepository<PublicCollege, Long> {

    Optional<PublicCollege> findBySlug(String slug);

    List<PublicCollege> findByStatusOrderByNameAsc(PublicCollegeStatus status);
}
