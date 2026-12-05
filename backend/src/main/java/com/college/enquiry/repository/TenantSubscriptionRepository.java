package com.college.enquiry.repository;

import com.college.enquiry.entity.TenantSubscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TenantSubscriptionRepository extends JpaRepository<TenantSubscription, Long> {

    @Query("""
            SELECT ts FROM TenantSubscription ts
            JOIN FETCH ts.plan
            JOIN FETCH ts.college
            WHERE ts.college.id = :collegePkId
            """)
    Optional<TenantSubscription> findByCollegeIdWithPlan(@Param("collegePkId") Long collegePkId);

    @Query("""
            SELECT ts FROM TenantSubscription ts
            JOIN FETCH ts.plan
            JOIN FETCH ts.college
            """)
    List<TenantSubscription> findAllWithPlanAndCollege();
}
