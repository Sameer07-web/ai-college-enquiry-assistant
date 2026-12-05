package com.college.enquiry.repository;

import com.college.enquiry.entity.MessageEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MessageRepository extends JpaRepository<MessageEntity, Long> {

    List<MessageEntity> findByConversation_IdOrderByCreatedAtAsc(Long conversationPkId);

    @Query("""
            SELECT m FROM MessageEntity m
            JOIN FETCH m.conversation
            JOIN FETCH m.college
            JOIN FETCH m.user
            WHERE m.college.id = :collegePkId
            ORDER BY m.createdAt DESC
            """)
    List<MessageEntity> findByCollegeIdWithDetails(@Param("collegePkId") Long collegePkId);

    Optional<MessageEntity> findByMessageIdAndUser_Id(String messageId, Long userId);

    long countByCollege_Id(Long collegePkId);

    long countByCollege_IdAndAbstainedTrue(Long collegePkId);

    long countByAbstainedTrue();
}
