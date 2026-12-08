package com.college.enquiry.repository;

import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA repository for {@link User} persistence.
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailNormalized(String emailNormalized);

    boolean existsByEmailNormalized(String emailNormalized);

    boolean existsByPlatformRole(PlatformRole platformRole);

    Optional<User> findByUserId(String userId);

    List<User> findAllByOrderByCreatedAtDesc();
}
