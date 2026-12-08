package com.college.enquiry.repository;

import com.college.enquiry.entity.RagEvaluationRunEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RagEvaluationRunRepository extends JpaRepository<RagEvaluationRunEntity, Long> {

    @Query("SELECT r FROM RagEvaluationRunEntity r JOIN FETCH r.dataset ORDER BY r.startedAt DESC")
    List<RagEvaluationRunEntity> findAllWithDatasetOrderByStartedAtDesc();

    @Query("SELECT r FROM RagEvaluationRunEntity r JOIN FETCH r.dataset WHERE r.runId = :runId")
    Optional<RagEvaluationRunEntity> findByRunIdWithDataset(@Param("runId") String runId);

    Optional<RagEvaluationRunEntity> findByRunId(String runId);
}
