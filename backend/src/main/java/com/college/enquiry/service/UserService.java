package com.college.enquiry.service;

import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

/**
 * Persistence service for {@link User} accounts.
 * Authentication and password hashing workflows are deferred to F3.2.
 */
@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Normalizes an email address for case-insensitive uniqueness checks.
     */
    public static String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    @Transactional
    public User createUser(String email, String fullName, PlatformRole platformRole) {
        if (fullName == null || fullName.isBlank()) {
            throw new IllegalArgumentException("Full name is required");
        }

        String trimmedEmail = email == null ? null : email.trim();
        String normalizedEmail = normalizeEmail(trimmedEmail);

        if (userRepository.existsByEmailNormalized(normalizedEmail)) {
            throw new DuplicateResourceException("A user with this email already exists");
        }

        User user = new User(
                UUID.randomUUID().toString(),
                trimmedEmail,
                normalizedEmail,
                fullName.trim(),
                platformRole != null ? platformRole : PlatformRole.USER,
                true
        );
        return userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public User getByUserId(String userId) {
        if (userId == null || userId.isBlank()) {
            throw new IllegalArgumentException("User ID is required");
        }
        return userRepository.findByUserId(userId.trim())
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + userId));
    }

    @Transactional(readOnly = true)
    public User getByEmail(String email) {
        String normalized = normalizeEmail(email);
        return userRepository.findByEmailNormalized(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found for email"));
    }
}
