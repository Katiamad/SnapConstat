package com.snapconstat.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class AccidentReportResponse {

    private String typeAccident;
    private String severity;
    private VehicleInfo vehicleA;
    private VehicleInfo vehicleB;
    private String description;
    private String weatherConditions;
    private String roadConditions;
    private List<String> recommendedActions;
    private String diagram;
}
