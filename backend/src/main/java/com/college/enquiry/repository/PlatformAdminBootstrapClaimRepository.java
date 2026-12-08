package com.college.enquiry.repository;

import com.college.enquiry.entity.PlatformAdminBootstrapClaim;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PlatformAdminBootstrapClaimRepository
        extends JpaRepository<PlatformAdminBootstrapClaim, String> {
}
