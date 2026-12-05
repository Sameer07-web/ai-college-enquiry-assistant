package com.college.enquiry.repository;

import com.college.enquiry.entity.EnquiryStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EnquiryStatusHistoryRepository extends JpaRepository<EnquiryStatusHistory, Long> {

    @Query("""
            SELECT h FROM EnquiryStatusHistory h
            JOIN FETCH h.changedBy
            WHERE h.enquiry.id = :enquiryPkId
            ORDER BY h.createdAt ASC
            """)
    List<EnquiryStatusHistory> findByEnquiryIdWithUser(@Param("enquiryPkId") Long enquiryPkId);
}
