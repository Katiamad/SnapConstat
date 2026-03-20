package com.snapconstat.controller;

import com.snapconstat.dto.CircumstancesRequest;
import com.snapconstat.dto.CircumstancesResult;
import com.snapconstat.dto.ConstatData;
import com.snapconstat.dto.LicenseInfo;
import com.snapconstat.service.ConstatService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/constat")
public class ConstatController {

    private final ConstatService constatService;

    public ConstatController(ConstatService constatService) {
        this.constatService = constatService;
    }

    /**
     * POST /api/constat/scan-license
     * Extrait les informations d'un permis de conduire via Gemini Vision.
     */
    @PostMapping(value = "/scan-license", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<LicenseInfo> scanLicense(
            @RequestPart("image") MultipartFile image
    ) throws Exception {
        return ResponseEntity.ok(constatService.scanLicense(image));
    }

    /**
     * POST /api/constat/analyze-circumstances
     * Analyse les circonstances de l'accident et coche automatiquement les cases officielles.
     */
    @PostMapping("/analyze-circumstances")
    public ResponseEntity<CircumstancesResult> analyzeCircumstances(
            @RequestBody CircumstancesRequest request
    ) throws Exception {
        return ResponseEntity.ok(constatService.analyzeCircumstances(request));
    }

    /**
     * POST /api/constat/auto-fill
     * Analyse une ou plusieurs photos et pré-remplit tous les champs du constat via Gemini.
     */
    @PostMapping(value = "/auto-fill", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ConstatData> autoFill(
            @RequestPart("images") List<MultipartFile> images
    ) throws Exception {
        return ResponseEntity.ok(constatService.autoFill(images));
    }
}
