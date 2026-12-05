package com.college.enquiry.repository;

import com.college.enquiry.entity.DocumentChunkEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DocumentChunkRepository extends JpaRepository<DocumentChunkEntity, Long> {

    List<DocumentChunkEntity> findByDocument_IdOrderByChunkIndexAsc(Long documentPkId);

    Optional<DocumentChunkEntity> findFirstByDocument_IdOrderByChunkIndexAsc(Long documentPkId);

    List<DocumentChunkEntity> findByCollege_IdAndChunkIdIn(Long collegePkId, List<String> chunkIds);

    void deleteByDocument_Id(Long documentPkId);
}
