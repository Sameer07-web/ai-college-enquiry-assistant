package com.college.enquiry.repository;

import com.college.enquiry.entity.DocumentProcessingJob;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DocumentProcessingJobRepository extends JpaRepository<DocumentProcessingJob, Long> {

    List<DocumentProcessingJob> findByDocument_IdOrderByCreatedAtDesc(Long documentPkId);

    void deleteByDocument_Id(Long documentPkId);
}
