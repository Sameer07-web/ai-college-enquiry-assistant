package com.college.enquiry.service;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.tenant.CollegeTenant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Persistence service for {@link College} tenant records.
 */
@Service
public class CollegeService {

    private final CollegeRepository collegeRepository;

    public CollegeService(CollegeRepository collegeRepository) {
        this.collegeRepository = collegeRepository;
    }

    @Transactional
    public College createCollege(String collegeId, String name) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("College name is required");
        }

        if (collegeRepository.existsByCollegeId(normalizedCollegeId)) {
            throw new DuplicateResourceException(
                    "College already exists with identifier: " + normalizedCollegeId);
        }

        College college = new College(normalizedCollegeId, name.trim(), CollegeStatus.ACTIVE);
        return collegeRepository.save(college);
    }

    @Transactional(readOnly = true)
    public College getByCollegeId(String collegeId) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        return collegeRepository.findByCollegeId(normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "College not found with identifier: " + normalizedCollegeId));
    }

    @Transactional(readOnly = true)
    public List<College> getActiveColleges() {
        return collegeRepository.findActiveColleges();
    }

    @Transactional
    public College updateStatus(String collegeId, CollegeStatus status) {
        if (status == null) {
            throw new IllegalArgumentException("College status is required");
        }
        College college = getByCollegeId(collegeId);
        college.setStatus(status);
        return collegeRepository.save(college);
    }
}
