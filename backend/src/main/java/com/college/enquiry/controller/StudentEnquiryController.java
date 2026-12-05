package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.StudentEnquiryDetailResponse;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.EnquiryService;
import com.college.enquiry.service.EnquiryWorkflowService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Global student portal enquiry endpoints scoped strictly by authenticated user ownership.
 */
@RestController
@RequestMapping("/api/v1/student/enquiries")
public class StudentEnquiryController {

    private final EnquiryService enquiryService;
    private final EnquiryWorkflowService enquiryWorkflowService;

    public StudentEnquiryController(
            EnquiryService enquiryService,
            EnquiryWorkflowService enquiryWorkflowService) {
        this.enquiryService = enquiryService;
        this.enquiryWorkflowService = enquiryWorkflowService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<EnquiryResponse>>> listOwnEnquiries(
            @AuthenticationPrincipal UserPrincipal principal) {
        List<EnquiryResponse> enquiries = enquiryService.getEnquiriesForStudent(principal.getId());
        return ResponseEntity.ok(ApiResponse.success(enquiries));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<EnquiryResponse>> getOwnEnquiry(
            @PathVariable("id") String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        EnquiryResponse enquiry = enquiryService.getEnquiryForStudent(id, principal.getId());
        return ResponseEntity.ok(ApiResponse.success(enquiry));
    }

    @GetMapping("/{id}/detail")
    public ResponseEntity<ApiResponse<StudentEnquiryDetailResponse>> getOwnEnquiryDetail(
            @PathVariable("id") String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        StudentEnquiryDetailResponse detail = enquiryWorkflowService.getStudentEnquiryDetail(id, principal.getId());
        return ResponseEntity.ok(ApiResponse.success(detail));
    }
}
