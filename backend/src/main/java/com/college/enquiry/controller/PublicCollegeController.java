package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeComparisonItem;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeDetail;
import com.college.enquiry.dto.StudentPortalDtos.PublicCollegeSummary;
import com.college.enquiry.service.StudentPortalService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Public read-only endpoint listing ACTIVE colleges for enquiry submission and student bookmarks.
 */
@RestController
@RequestMapping("/api/v1/colleges")
public class PublicCollegeController {

    private final StudentPortalService studentPortalService;

    public PublicCollegeController(StudentPortalService studentPortalService) {
        this.studentPortalService = studentPortalService;
    }

    @GetMapping("/active")
    public ResponseEntity<ApiResponse<List<PublicCollegeSummary>>> listActiveColleges() {
        return ResponseEntity.ok(ApiResponse.success(studentPortalService.listActiveColleges()));
    }

    @GetMapping("/compare")
    public ResponseEntity<ApiResponse<List<PublicCollegeComparisonItem>>> compareColleges(
            @RequestParam("collegeIds") List<String> collegeIds) {
        return ResponseEntity.ok(ApiResponse.success(
                studentPortalService.comparePublicColleges(collegeIds)));
    }

    @GetMapping("/{collegeSlug}")
    public ResponseEntity<ApiResponse<PublicCollegeDetail>> getCollegeDetail(
            @PathVariable("collegeSlug") String collegeSlug) {
        return ResponseEntity.ok(ApiResponse.success(
                studentPortalService.getPublicCollegeDetail(collegeSlug)));
    }
}
