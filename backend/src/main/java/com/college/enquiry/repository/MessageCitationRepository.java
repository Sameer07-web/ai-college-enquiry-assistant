package com.college.enquiry.repository;

import com.college.enquiry.entity.MessageCitationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MessageCitationRepository extends JpaRepository<MessageCitationEntity, Long> {

    List<MessageCitationEntity> findByMessage_IdInOrderByScoreDesc(List<Long> messageIds);

    List<MessageCitationEntity> findByMessage_IdOrderByScoreDesc(Long messagePkId);
}
