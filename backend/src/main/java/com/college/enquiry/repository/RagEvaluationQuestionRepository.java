package com.college.enquiry.repository;

import com.college.enquiry.entity.RagEvaluationQuestionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RagEvaluationQuestionRepository extends JpaRepository<RagEvaluationQuestionEntity, Long> {

    List<RagEvaluationQuestionEntity> findByDataset_IdOrderByQuestionCodeAsc(Long datasetId);

    long countByDataset_Id(Long datasetId);
}
