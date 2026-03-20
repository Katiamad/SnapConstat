package com.snapconstat.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class VehicleInfo {
    private String position;
    private String color;
    private String type;
    private String damage;
}
