package com.college.enquiry.repository;

import com.college.enquiry.entity.MessageFeedbackEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MessageFeedbackRepository extends JpaRepository<MessageFeedbackEntity, Long> {

    Optional<MessageFeedbackEntity> findByMessage_IdAndUser_Id(Long messagePkId, Long userId);

    List<MessageFeedbackEntity> findByMessage_IdInAndUser_Id(List<Long> messageIds, Long userId);

    @Query("SELECT COUNT(f) FROM MessageFeedbackEntity f WHERE f.message.college.id = :collegePkId AND f.helpful = :helpful")
    long countByCollegeIdAndHelpful(@Param("collegePkId") Long collegePkId, @Param("helpful") boolean helpful);
}
