package com.college.enquiry.repository;

import com.college.enquiry.entity.UserMfaSecret;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserMfaSecretRepository extends JpaRepository<UserMfaSecret, Long> {

    Optional<UserMfaSecret> findByUser_Id(Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM UserMfaSecret m WHERE m.user.id = :userId")
    Optional<UserMfaSecret> findByUserIdForUpdate(@Param("userId") Long userId);
}
