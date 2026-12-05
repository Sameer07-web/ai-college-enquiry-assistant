package com.college.enquiry.repository;

import com.college.enquiry.entity.EnquiryResponseEntity;
import com.college.enquiry.entity.EnquiryResponseType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EnquiryResponseRepository extends JpaRepository<EnquiryResponseEntity, Long> {

    @Query("""
            SELECT r FROM EnquiryResponseEntity r
            JOIN FETCH r.author
            WHERE r.enquiry.id = :enquiryPkId
            ORDER BY r.createdAt ASC
            """)
    List<EnquiryResponseEntity> findAllByEnquiryIdWithAuthor(@Param("enquiryPkId") Long enquiryPkId);

    @Query("""
            SELECT r FROM EnquiryResponseEntity r
            JOIN FETCH r.author
            WHERE r.enquiry.id = :enquiryPkId
              AND r.responseType = :responseType
            ORDER BY r.createdAt ASC
            """)
    List<EnquiryResponseEntity> findByEnquiryIdAndTypeWithAuthor(
            @Param("enquiryPkId") Long enquiryPkId,
            @Param("responseType") EnquiryResponseType responseType);
}
