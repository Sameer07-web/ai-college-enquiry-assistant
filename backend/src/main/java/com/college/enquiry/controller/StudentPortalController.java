package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.StudentDataExportResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.StudentDocumentItem;
import com.college.enquiry.dto.StudentPortalDtos.SavedCollegeItem;
import com.college.enquiry.dto.StudentPortalDtos.StudentDashboardResponse;
import com.college.enquiry.dto.StudentPortalDtos.StudentProfileResponse;
import com.college.enquiry.dto.StudentPortalDtos.UpdateStudentProfileRequest;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.ComplianceAndPreferencesService;
import com.college.enquiry.service.StudentDocumentService;
import com.college.enquiry.service.StudentDocumentService.DownloadedStudentDocument;
import com.college.enquiry.service.StudentPortalService;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Authenticated student portal endpoints for dashboard, academic profile, saved colleges,
 * private personal document vault (C-06), and DPDP/GDPR data portability export (L-09).
 */
@RestController
@RequestMapping("/api/v1/student")
public class StudentPortalController {

    private final StudentPortalService studentPortalService;
    private final StudentDocumentService studentDocumentService;
    private final ComplianceAndPreferencesService complianceAndPreferencesService;

    public StudentPortalController(
            StudentPortalService studentPortalService,
            StudentDocumentService studentDocumentService,
            ComplianceAndPreferencesService complianceAndPreferencesService) {
        this.studentPortalService = studentPortalService;
        this.studentDocumentService = studentDocumentService;
        this.complianceAndPreferencesService = complianceAndPreferencesService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<StudentDashboardResponse>> getDashboard(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                studentPortalService.getDashboard(principal.getId())));
    }

    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<StudentProfileResponse>> getProfile(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                studentPortalService.getProfile(principal.getId())));
    }

    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<StudentProfileResponse>> updateProfile(
            @Valid @RequestBody UpdateStudentProfileRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        StudentProfileResponse updated = studentPortalService.updateProfile(principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Profile updated", updated));
    }

    @GetMapping("/saved-colleges")
    public ResponseEntity<ApiResponse<List<SavedCollegeItem>>> listSavedColleges(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                studentPortalService.listSavedColleges(principal.getId())));
    }

    @PostMapping("/saved-colleges/{collegeSlug}")
    public ResponseEntity<ApiResponse<SavedCollegeItem>> saveCollege(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        SavedCollegeItem saved = studentPortalService.saveCollege(principal.getId(), collegeSlug);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("College saved", saved));
    }

    @DeleteMapping("/saved-colleges/{collegeSlug}")
    public ResponseEntity<ApiResponse<Void>> removeSavedCollege(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        studentPortalService.removeSavedCollege(principal.getId(), collegeSlug);
        return ResponseEntity.ok(ApiResponse.success("College removed from saved list", null));
    }

    @GetMapping("/documents")
    public ResponseEntity<ApiResponse<List<StudentDocumentItem>>> listPersonalDocuments(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                studentDocumentService.listPersonalDocuments(principal)));
    }

    @PostMapping("/documents")
    public ResponseEntity<ApiResponse<StudentDocumentItem>> uploadPersonalDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "notes", required = false) String notes,
            @AuthenticationPrincipal UserPrincipal principal) {
        StudentDocumentItem uploaded = studentDocumentService.uploadPersonalDocument(
                principal, file, title, notes);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Personal document stored", uploaded));
    }

    @GetMapping("/documents/{documentId}/download")
    public ResponseEntity<byte[]> downloadPersonalDocument(
            @PathVariable("documentId") String documentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        DownloadedStudentDocument downloaded = studentDocumentService.downloadPersonalDocument(principal, documentId);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(downloaded.filename())
                .build());
        headers.add("X-Content-Type-Options", "nosniff");
        return new ResponseEntity<>(downloaded.bytes(), headers, HttpStatus.OK);
    }

    @DeleteMapping("/documents/{documentId}")
    public ResponseEntity<ApiResponse<Void>> deletePersonalDocument(
            @PathVariable("documentId") String documentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        studentDocumentService.deletePersonalDocument(principal, documentId);
        return ResponseEntity.ok(ApiResponse.success("Personal document deleted", null));
    }

    @GetMapping("/data-export")
    public ResponseEntity<ApiResponse<StudentDataExportResponse>> exportStudentData(
            @AuthenticationPrincipal UserPrincipal principal) {
        StudentDataExportResponse export = complianceAndPreferencesService.exportUserData(principal);
        HttpHeaders headers = new HttpHeaders();
        headers.add("X-Content-Type-Options", "nosniff");
        return ResponseEntity.ok()
                .headers(headers)
                .body(ApiResponse.success("Personal data export generated", export));
    }
}
