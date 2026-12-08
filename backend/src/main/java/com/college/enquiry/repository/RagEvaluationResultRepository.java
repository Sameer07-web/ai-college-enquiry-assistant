package com.college.enquiry.repository;

import com.college.enquiry.entity.RagEvaluationResultEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RagEvaluationResultRepository extends JpaRepository<RagEvaluationResultEntity, Long> {

    @Query("SELECT res FROM RagEvaluationResultEntity res JOIN FETCH res.question WHERE res.run.id = :runId ORDER BY res.question.questionCode ASC")
    List<RagEvaluationResultEntity> findByRunIdWithQuestionOrderByCode(@Param("runId") Long runId);
}
