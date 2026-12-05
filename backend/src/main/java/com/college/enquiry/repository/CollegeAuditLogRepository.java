package com.college.enquiry.repository;

import com.college.enquiry.entity.CollegeAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CollegeAuditLogRepository extends JpaRepository<CollegeAuditLog, Long> {

    List<CollegeAuditLog> findTop100ByCollege_IdOrderByCreatedAtDesc(Long collegePkId);
}
