package com.college.enquiry.service;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeAuditLog;
import com.college.enquiry.entity.PlatformAuditLog;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.CollegeAuditLogRepository;
import com.college.enquiry.repository.PlatformAuditLogRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Persists strictly separated {@link PlatformAuditLog} and {@link CollegeAuditLog} trails (G-06).
 */
@Service
public class AuditService {

    private static final int MAX_DETAILS_LENGTH = 1000;

    private final PlatformAuditLogRepository platformAuditLogRepository;
    private final CollegeAuditLogRepository collegeAuditLogRepository;
    private final UserRepository userRepository;

    public AuditService(
            PlatformAuditLogRepository platformAuditLogRepository,
            CollegeAuditLogRepository collegeAuditLogRepository,
            UserRepository userRepository) {
        this.platformAuditLogRepository = platformAuditLogRepository;
        this.collegeAuditLogRepository = collegeAuditLogRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void recordPlatformEvent(
            UserPrincipal actor,
            String action,
            String targetType,
            String targetId,
            String details) {
        User actorUser = resolveActor(actor);
        String actorEmail = actor != null && actor.getEmail() != null ? actor.getEmail() : "system";
        platformAuditLogRepository.save(new PlatformAuditLog(
                UUID.randomUUID().toString(),
                actorUser,
                actorEmail,
                truncate(action, 80),
                truncate(targetType, 60),
                truncate(targetId, 100),
                truncate(details, MAX_DETAILS_LENGTH)
        ));
    }

    @Transactional
    public void recordCollegeEvent(
            College college,
            UserPrincipal actor,
            String action,
            String targetType,
            String targetId,
            String details) {
        if (college == null) {
            return;
        }
        User actorUser = resolveActor(actor);
        String actorEmail = actor != null && actor.getEmail() != null ? actor.getEmail() : "system";
        collegeAuditLogRepository.save(new CollegeAuditLog(
                UUID.randomUUID().toString(),
                college,
                actorUser,
                actorEmail,
                truncate(action, 80),
                truncate(targetType, 60),
                truncate(targetId, 100),
                truncate(details, MAX_DETAILS_LENGTH)
        ));
    }

    private User resolveActor(UserPrincipal actor) {
        if (actor == null || actor.getId() == null) {
            return null;
        }
        return userRepository.findById(actor.getId()).orElse(null);
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength);
    }
}
