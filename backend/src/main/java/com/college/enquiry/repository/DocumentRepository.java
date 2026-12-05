package com.college.enquiry.repository;

import com.college.enquiry.entity.DocumentEntity;
import com.college.enquiry.entity.DocumentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DocumentRepository extends JpaRepository<DocumentEntity, Long> {

    List<DocumentEntity> findByCollege_IdOrderByCreatedAtDesc(Long collegePkId);

    List<DocumentEntity> findByCollege_IdAndStatusOrderByCreatedAtDesc(Long collegePkId, DocumentStatus status);

    Optional<DocumentEntity> findByDocumentIdAndCollege_Id(String documentId, Long collegePkId);

    long countByCollege_IdAndStatus(Long collegePkId, DocumentStatus status);

    long countByCollege_Id(Long collegePkId);

    @Query("SELECT COALESCE(SUM(d.fileSizeBytes), 0) FROM DocumentEntity d WHERE d.college.id = :collegePkId")
    long sumFileSizeBytesByCollegeId(@Param("collegePkId") Long collegePkId);
}
