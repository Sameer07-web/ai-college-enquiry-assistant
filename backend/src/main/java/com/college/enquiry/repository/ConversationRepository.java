package com.college.enquiry.repository;

import com.college.enquiry.entity.ConversationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ConversationRepository extends JpaRepository<ConversationEntity, Long> {

    @Query("""
            SELECT c FROM ConversationEntity c
            JOIN FETCH c.college
            WHERE c.user.id = :userId
            ORDER BY c.updatedAt DESC
            """)
    List<ConversationEntity> findByUserIdWithCollegeOrderByUpdatedAtDesc(@Param("userId") Long userId);

    Optional<ConversationEntity> findByConversationIdAndUser_Id(String conversationId, Long userId);

    Optional<ConversationEntity> findByConversationIdAndUser_IdAndCollege_Id(
            String conversationId, Long userId, Long collegePkId);

    long countByCollege_Id(Long collegePkId);

    long countByUser_Id(Long userId);
}
