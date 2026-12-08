package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.RagEvaluationDtos.DatasetSummaryDto;
import com.college.enquiry.dto.RagEvaluationDtos.EvaluationOverviewDto;
import com.college.enquiry.dto.RagEvaluationDtos.RunDetailDto;
import com.college.enquiry.dto.RagEvaluationDtos.RunEvaluationRequest;
import com.college.enquiry.dto.RagEvaluationDtos.RunSummaryDto;
import com.college.enquiry.evaluation.RagEvaluationService;
import com.college.enquiry.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Internal Platform Super Admin endpoints for RAG evaluation datasets, runs, and quality reports.
 * Strictly restricted to {@code PLATFORM_ADMIN}.
 */
@RestController
@RequestMapping("/api/v1/platform/rag-evaluation")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class PlatformRagEvaluationController {

    private final RagEvaluationService ragEvaluationService;

    public PlatformRagEvaluationController(RagEvaluationService ragEvaluationService) {
        this.ragEvaluationService = ragEvaluationService;
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<EvaluationOverviewDto>> getOverview() {
        return ResponseEntity.ok(ApiResponse.success(ragEvaluationService.getOverview()));
    }

    @PostMapping("/datasets/bootstrap")
    public ResponseEntity<ApiResponse<DatasetSummaryDto>> bootstrapBenchmark(
            @AuthenticationPrincipal UserPrincipal principal) {
        DatasetSummaryDto dataset = ragEvaluationService.bootstrapDatasetAndFixtures(principal.getEmail());
        return ResponseEntity.ok(ApiResponse.success("Benchmark dataset and fixtures ready", dataset));
    }

    @GetMapping("/runs")
    public ResponseEntity<ApiResponse<List<RunSummaryDto>>> listRuns() {
        return ResponseEntity.ok(ApiResponse.success(ragEvaluationService.listRuns()));
    }

    @PostMapping("/runs")
    public ResponseEntity<ApiResponse<RunDetailDto>> runEvaluation(
            @Valid @RequestBody(required = false) RunEvaluationRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        RunDetailDto detail = ragEvaluationService.executeEvaluationRun(request, principal.getEmail());
        return ResponseEntity.ok(ApiResponse.success("RAG evaluation run completed", detail));
    }

    @GetMapping("/runs/{runId}")
    public ResponseEntity<ApiResponse<RunDetailDto>> getRunDetail(@PathVariable("runId") String runId) {
        return ResponseEntity.ok(ApiResponse.success(ragEvaluationService.getRunDetail(runId)));
    }

    @GetMapping("/runs/{runId}/export")
    public ResponseEntity<String> exportRunReport(
            @PathVariable("runId") String runId,
            @RequestParam(name = "format", defaultValue = "json") String format) {
        String payload = ragEvaluationService.exportRunReport(runId, format);
        if ("csv".equalsIgnoreCase(format)) {
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"rag-eval-" + runId + ".csv\"")
                    .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                    .body(payload);
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"rag-eval-" + runId + ".json\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload);
    }
}
