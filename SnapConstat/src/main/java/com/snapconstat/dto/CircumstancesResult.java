package com.snapconstat.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class CircumstancesResult {
    private List<Integer> conducteurA;
    private List<Integer> conducteurB;
    private String explication;
}
