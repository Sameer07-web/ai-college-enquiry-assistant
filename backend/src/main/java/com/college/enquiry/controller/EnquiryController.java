package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.dto.EnquiryTrackingDtos.SecureEnquiryTrackingRequest;
import com.college.enquiry.dto.EnquiryTrackingDtos.SecureEnquiryTrackingResponse;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.EnquiryService;
import com.college.enquiry.tenant.CollegeTenant;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controller exposing prospective student enquiry submission, privacy-minimized
 * token tracking, and authenticated enquiry detail retrieval.
 */
@RestController
@RequestMapping("/api/v1/enquiries")
public class EnquiryController {

    private final EnquiryService enquiryService;

    public EnquiryController(EnquiryService enquiryService) {
        this.enquiryService = enquiryService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<EnquiryResponse>> createEnquiry(
            @Valid @RequestBody EnquiryRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        EnquiryResponse response = enquiryService.submitEnquiry(request, principal);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("Enquiry submitted successfully", response));
    }

    @PostMapping("/track")
    public ResponseEntity<ApiResponse<SecureEnquiryTrackingResponse>> trackEnquiry(
            @Valid @RequestBody SecureEnquiryTrackingRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = httpRequest.getRemoteAddr() != null ? httpRequest.getRemoteAddr() : "unknown";
        SecureEnquiryTrackingResponse response = enquiryService.trackEnquiryWithToken(request, clientIp);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /**
     * Authenticated enquiry retrieval. Enforces student ownership or active
     * institutional membership / platform admin role on the server.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<EnquiryResponse>> getEnquiry(
            @PathVariable("id") String id,
            @RequestHeader(value = CollegeTenant.TENANT_HEADER, required = false) String collegeId,
            @AuthenticationPrincipal UserPrincipal principal) {
        EnquiryResponse response = enquiryService.getAuthorizedEnquiryById(id, collegeId, principal);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
