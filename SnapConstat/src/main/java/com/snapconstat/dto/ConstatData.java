package com.snapconstat.dto;

import java.util.List;

public class ConstatData {

    // ── Section 1 — Accident ──
    private String date;
    private String heure;
    private String pays;
    private String lieu;
    private String blesses;          // "oui" | "non" | ""
    private String degatsMateriels;  // "oui" | "non" | ""

    // ── Section 2 — Témoins ──
    private String temoins;

    // ── Vehicle A ──
    private AssureInfo assureA;
    private VehiculeData vehiculeA;
    private AssuranceInfo assuranceA;
    private ConducteurData conducteurA;
    private List<Integer> circonstancesA;
    private List<String> zonesChocA;
    private String observationsA;

    // ── Vehicle B ──
    private AssureInfo assureB;
    private VehiculeData vehiculeB;
    private AssuranceInfo assuranceB;
    private ConducteurData conducteurB;
    private List<Integer> circonstancesB;
    private List<String> zonesChocB;
    private String observationsB;

    // ── Section — Description ──
    private String pointChoc;
    private String description;

    // ──── Nested DTOs ────

    public static class AssureInfo {
        private String nom;
        private String prenom;
        private String adresse;
        private String telephone;
        private String email;

        public String getNom() { return nom; }
        public void setNom(String nom) { this.nom = nom; }
        public String getPrenom() { return prenom; }
        public void setPrenom(String prenom) { this.prenom = prenom; }
        public String getAdresse() { return adresse; }
        public void setAdresse(String adresse) { this.adresse = adresse; }
        public String getTelephone() { return telephone; }
        public void setTelephone(String telephone) { this.telephone = telephone; }
        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
    }

    public static class VehiculeData {
        private String immatriculation;
        private String marque;
        private String modele;
        private String pays;

        public String getImmatriculation() { return immatriculation; }
        public void setImmatriculation(String immatriculation) { this.immatriculation = immatriculation; }
        public String getMarque() { return marque; }
        public void setMarque(String marque) { this.marque = marque; }
        public String getModele() { return modele; }
        public void setModele(String modele) { this.modele = modele; }
        public String getPays() { return pays; }
        public void setPays(String pays) { this.pays = pays; }
    }

    public static class AssuranceInfo {
        private String societe;
        private String numeroContrat;
        private String carteVerte;
        private String validiteDebut;
        private String validiteFin;
        private String agence;

        public String getSociete() { return societe; }
        public void setSociete(String societe) { this.societe = societe; }
        public String getNumeroContrat() { return numeroContrat; }
        public void setNumeroContrat(String numeroContrat) { this.numeroContrat = numeroContrat; }
        public String getCarteVerte() { return carteVerte; }
        public void setCarteVerte(String carteVerte) { this.carteVerte = carteVerte; }
        public String getValiditeDebut() { return validiteDebut; }
        public void setValiditeDebut(String validiteDebut) { this.validiteDebut = validiteDebut; }
        public String getValiditeFin() { return validiteFin; }
        public void setValiditeFin(String validiteFin) { this.validiteFin = validiteFin; }
        public String getAgence() { return agence; }
        public void setAgence(String agence) { this.agence = agence; }
    }

    public static class ConducteurData {
        private String nom;
        private String prenom;
        private String adresse;
        private String telephone;
        private String dateNaissance;
        private String numeroPermis;
        private String permisCategorie;
        private String permisExpiration;

        public String getNom() { return nom; }
        public void setNom(String nom) { this.nom = nom; }
        public String getPrenom() { return prenom; }
        public void setPrenom(String prenom) { this.prenom = prenom; }
        public String getAdresse() { return adresse; }
        public void setAdresse(String adresse) { this.adresse = adresse; }
        public String getTelephone() { return telephone; }
        public void setTelephone(String telephone) { this.telephone = telephone; }
        public String getDateNaissance() { return dateNaissance; }
        public void setDateNaissance(String dateNaissance) { this.dateNaissance = dateNaissance; }
        public String getNumeroPermis() { return numeroPermis; }
        public void setNumeroPermis(String numeroPermis) { this.numeroPermis = numeroPermis; }
        public String getPermisCategorie() { return permisCategorie; }
        public void setPermisCategorie(String permisCategorie) { this.permisCategorie = permisCategorie; }
        public String getPermisExpiration() { return permisExpiration; }
        public void setPermisExpiration(String permisExpiration) { this.permisExpiration = permisExpiration; }
    }

    // ── Getters/Setters ──

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }
    public String getHeure() { return heure; }
    public void setHeure(String heure) { this.heure = heure; }
    public String getPays() { return pays; }
    public void setPays(String pays) { this.pays = pays; }
    public String getLieu() { return lieu; }
    public void setLieu(String lieu) { this.lieu = lieu; }
    public String getBlesses() { return blesses; }
    public void setBlesses(String blesses) { this.blesses = blesses; }
    public String getDegatsMateriels() { return degatsMateriels; }
    public void setDegatsMateriels(String degatsMateriels) { this.degatsMateriels = degatsMateriels; }
    public String getTemoins() { return temoins; }
    public void setTemoins(String temoins) { this.temoins = temoins; }
    public AssureInfo getAssureA() { return assureA; }
    public void setAssureA(AssureInfo assureA) { this.assureA = assureA; }
    public VehiculeData getVehiculeA() { return vehiculeA; }
    public void setVehiculeA(VehiculeData vehiculeA) { this.vehiculeA = vehiculeA; }
    public AssuranceInfo getAssuranceA() { return assuranceA; }
    public void setAssuranceA(AssuranceInfo assuranceA) { this.assuranceA = assuranceA; }
    public ConducteurData getConducteurA() { return conducteurA; }
    public void setConducteurA(ConducteurData conducteurA) { this.conducteurA = conducteurA; }
    public List<Integer> getCirconstancesA() { return circonstancesA; }
    public void setCirconstancesA(List<Integer> circonstancesA) { this.circonstancesA = circonstancesA; }
    public List<String> getZonesChocA() { return zonesChocA; }
    public void setZonesChocA(List<String> zonesChocA) { this.zonesChocA = zonesChocA; }
    public String getObservationsA() { return observationsA; }
    public void setObservationsA(String observationsA) { this.observationsA = observationsA; }
    public AssureInfo getAssureB() { return assureB; }
    public void setAssureB(AssureInfo assureB) { this.assureB = assureB; }
    public VehiculeData getVehiculeB() { return vehiculeB; }
    public void setVehiculeB(VehiculeData vehiculeB) { this.vehiculeB = vehiculeB; }
    public AssuranceInfo getAssuranceB() { return assuranceB; }
    public void setAssuranceB(AssuranceInfo assuranceB) { this.assuranceB = assuranceB; }
    public ConducteurData getConducteurB() { return conducteurB; }
    public void setConducteurB(ConducteurData conducteurB) { this.conducteurB = conducteurB; }
    public List<Integer> getCirconstancesB() { return circonstancesB; }
    public void setCirconstancesB(List<Integer> circonstancesB) { this.circonstancesB = circonstancesB; }
    public List<String> getZonesChocB() { return zonesChocB; }
    public void setZonesChocB(List<String> zonesChocB) { this.zonesChocB = zonesChocB; }
    public String getObservationsB() { return observationsB; }
    public void setObservationsB(String observationsB) { this.observationsB = observationsB; }
    public String getPointChoc() { return pointChoc; }
    public void setPointChoc(String pointChoc) { this.pointChoc = pointChoc; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
