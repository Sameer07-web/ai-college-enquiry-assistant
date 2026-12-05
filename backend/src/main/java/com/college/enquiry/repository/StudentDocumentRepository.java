package com.college.enquiry.repository;

import com.college.enquiry.entity.StudentDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudentDocumentRepository extends JpaRepository<StudentDocument, Long> {

    List<StudentDocument> findByUser_IdOrderByCreatedAtDesc(Long userId);

    Optional<StudentDocument> findByDocumentIdAndUser_Id(String documentId, Long userId);

    long countByUser_Id(Long userId);
}
