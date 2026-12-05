package com.college.enquiry.repository;

import com.college.enquiry.entity.SupportTicket;
import com.college.enquiry.entity.TicketStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    @Query("""
            SELECT t FROM SupportTicket t
            JOIN FETCH t.college
            WHERE t.college.id = :collegePkId
            ORDER BY t.createdAt DESC
            """)
    List<SupportTicket> findByCollegeIdOrderByCreatedAtDesc(@Param("collegePkId") Long collegePkId);

    @Query("""
            SELECT t FROM SupportTicket t
            JOIN FETCH t.college
            ORDER BY t.createdAt DESC
            """)
    List<SupportTicket> findAllWithCollegeOrderByCreatedAtDesc();

    Optional<SupportTicket> findByTicketId(String ticketId);

    long countByStatusIn(List<TicketStatus> statuses);
}
