package com.snapconstat.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class LicenseInfo {
    private String nom;
    private String prenom;
    private String dateNaissance;
    private String numeroPermis;
    private String dateDelivrance;
    private String dateExpiration;
    private String adresse;
}
