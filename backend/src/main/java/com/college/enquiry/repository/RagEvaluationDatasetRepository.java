package com.college.enquiry.repository;

import com.college.enquiry.entity.RagEvaluationDatasetEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RagEvaluationDatasetRepository extends JpaRepository<RagEvaluationDatasetEntity, Long> {

    Optional<RagEvaluationDatasetEntity> findByDatasetCode(String datasetCode);

    Optional<RagEvaluationDatasetEntity> findByDatasetId(String datasetId);

    List<RagEvaluationDatasetEntity> findAllByOrderByCreatedAtDesc();
}
