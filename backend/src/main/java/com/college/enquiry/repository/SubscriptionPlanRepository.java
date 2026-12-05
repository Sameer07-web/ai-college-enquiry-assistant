package com.college.enquiry.repository;

import com.college.enquiry.entity.SubscriptionPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubscriptionPlanRepository extends JpaRepository<SubscriptionPlan, Long> {

    Optional<SubscriptionPlan> findByPlanCodeIgnoreCase(String planCode);

    List<SubscriptionPlan> findAllByOrderByMonthlyPriceUsdAsc();
}
