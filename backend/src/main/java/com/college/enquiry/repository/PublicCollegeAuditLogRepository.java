package com.college.enquiry.repository;

import com.college.enquiry.entity.PublicCollegeAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PublicCollegeAuditLogRepository extends JpaRepository<PublicCollegeAuditLog, Long> {
    List<PublicCollegeAuditLog> findByCollegeSlugOrderByCreatedAtDesc(String collegeSlug);
}
