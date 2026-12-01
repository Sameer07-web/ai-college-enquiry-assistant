package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.service.EnquiryService;
import com.college.enquiry.tenant.CollegeTenant;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controller exposing prospective student enquiry operations.
 *
 * <p><strong>Phase 2 Security Note:</strong> Client-supplied {@code collegeId} (in the request body
 * or {@value CollegeTenant#TENANT_HEADER} header) is temporary requested tenant context only.
 * Server-side authentication and tenant membership authorization are planned for Phase 3+.
 */
@RestController
@RequestMapping("/api/v1/enquiries")
public class EnquiryController {

    private final EnquiryService enquiryService;

    public EnquiryController(EnquiryService enquiryService) {
        this.enquiryService = enquiryService;
    }

    /**
     * Submits a new college enquiry.
     *
     * @param request validated enquiry payload
     * @return ApiResponse containing the created EnquiryResponse
     */
    @PostMapping
    public ResponseEntity<ApiResponse<EnquiryResponse>> createEnquiry(
            @Valid @RequestBody EnquiryRequest request) {

        EnquiryResponse response = enquiryService.submitEnquiry(request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("Enquiry submitted successfully", response));
    }

    /**
     * Retrieves an existing enquiry by its external UUID within the requested college context.
     *
     * @param id enquiry UUID
     * @param collegeId requested college context from {@value CollegeTenant#TENANT_HEADER} header
     * @return ApiResponse containing the EnquiryResponse
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<EnquiryResponse>> getEnquiry(
            @PathVariable("id") String id,
            @RequestHeader(value = CollegeTenant.TENANT_HEADER, required = false) String collegeId) {
        EnquiryResponse response = enquiryService.getEnquiryById(id, collegeId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
