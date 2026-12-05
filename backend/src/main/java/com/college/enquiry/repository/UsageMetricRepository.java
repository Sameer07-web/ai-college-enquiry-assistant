package com.college.enquiry.repository;

import com.college.enquiry.entity.UsageMetric;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UsageMetricRepository extends JpaRepository<UsageMetric, Long> {

    Optional<UsageMetric> findByCollege_IdAndPeriodYm(Long collegePkId, String periodYm);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM UsageMetric u WHERE u.college.id = :collegePkId AND u.periodYm = :periodYm")
    Optional<UsageMetric> findByCollegeIdAndPeriodYmForUpdate(
            @Param("collegePkId") Long collegePkId,
            @Param("periodYm") String periodYm);

    List<UsageMetric> findByPeriodYm(String periodYm);
}
