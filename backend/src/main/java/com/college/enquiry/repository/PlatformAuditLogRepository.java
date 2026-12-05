package com.college.enquiry.repository;

import com.college.enquiry.entity.PlatformAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PlatformAuditLogRepository extends JpaRepository<PlatformAuditLog, Long> {

    List<PlatformAuditLog> findTop100ByOrderByCreatedAtDesc();
}
