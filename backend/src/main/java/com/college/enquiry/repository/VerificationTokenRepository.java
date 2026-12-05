package com.college.enquiry.repository;

import com.college.enquiry.entity.VerificationToken;
import com.college.enquiry.entity.VerificationTokenType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VerificationTokenRepository extends JpaRepository<VerificationToken, Long> {

    @Query("""
            SELECT vt FROM VerificationToken vt
            JOIN FETCH vt.user
            WHERE vt.tokenHash = :tokenHash
            """)
    Optional<VerificationToken> findByTokenHashWithUser(@Param("tokenHash") String tokenHash);

    List<VerificationToken> findByUser_IdAndTokenTypeAndUsedAtIsNull(
            Long userId,
            VerificationTokenType tokenType);
}
