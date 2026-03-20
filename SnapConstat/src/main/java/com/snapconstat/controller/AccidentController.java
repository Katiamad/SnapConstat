package com.snapconstat.controller;

import com.snapconstat.dto.AccidentReportResponse;
import com.snapconstat.service.AccidentAnalysisService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/accident")
public class AccidentController {

    private static final Logger log = LoggerFactory.getLogger(AccidentController.class);

    private final AccidentAnalysisService analysisService;

    public AccidentController(AccidentAnalysisService analysisService) {
        this.analysisService = analysisService;
    }

    /**
     * POST /api/accident/analyze
     *
     * Accepts a multipart form with:
     *   - image: the accident scene photo
     *   - description: the driver's text description of the accident
     *
     * Returns a structured accident report JSON.
     */
    @PostMapping(value = "/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AccidentReportResponse> analyze(
            @RequestPart("image") MultipartFile image,
            @RequestParam("description") String description
    ) throws Exception {

        log.info("Received accident analysis request. File: {}, Size: {} bytes, Description length: {}",
                image.getOriginalFilename(), image.getSize(), description.length());

        // Basic validation
        if (image.isEmpty()) {
            throw new IllegalArgumentException("Please provide an accident scene image.");
        }
        if (description == null || description.isBlank()) {
            throw new IllegalArgumentException("Please provide a description of the accident.");
        }
        if (description.length() > 2000) {
            throw new IllegalArgumentException("Description is too long (max 2000 characters).");
        }

        AccidentReportResponse report = analysisService.analyze(image, description);

        log.info("Analysis complete. Accident type: {}, Severity: {}", report.getTypeAccident(), report.getSeverity());

        return ResponseEntity.ok(report);
    }

    /**
     * GET /api/accident/health
     * Simple health check endpoint.
     */
    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("SnapConstat API is running!");
    }
}
