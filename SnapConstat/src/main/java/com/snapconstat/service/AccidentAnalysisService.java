package com.snapconstat.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.snapconstat.dto.AccidentReportResponse;
import com.snapconstat.exception.GeminiApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AccidentAnalysisService {

    private static final Logger log = LoggerFactory.getLogger(AccidentAnalysisService.class);

    private static final String PROMPT_TEMPLATE = """
            Tu es un expert en analyse de rapports d'accidents pour les assurances.
            Analyse la photo de la scène d'accident et la description fournie par l'utilisateur.

            Réponds UNIQUEMENT avec un objet JSON valide (sans markdown, sans balises, sans texte supplémentaire) en respectant EXACTEMENT ce schéma :

            {
              "typeAccident": "type d'accident : choc arrière, choc latéral, choc frontal, stationnement, tonneau, etc.",
              "severity": "MINEUR ou MODÉRÉ ou GRAVE",
              "vehicleA": {
                "position": "position/direction du véhicule A sur la scène",
                "color": "couleur du véhicule A (ou Inconnue si non visible)",
                "type": "type de véhicule : berline, SUV, camion, moto, etc.",
                "damage": "description des dégâts visibles sur le véhicule A"
              },
              "vehicleB": {
                "position": "position/direction du véhicule B sur la scène",
                "color": "couleur du véhicule B (ou Inconnue si non visible)",
                "type": "type de véhicule : berline, SUV, camion, moto, etc.",
                "damage": "description des dégâts visibles sur le véhicule B"
              },
              "description": "résumé objectif en 2-3 phrases de comment l'accident s'est produit",
              "weatherConditions": "conditions météo visibles sur l'image ou déduites de la description, ou Inconnue",
              "roadConditions": "état de la chaussée : sèche, mouillée, verglacée, gravillons, etc.",
              "recommendedActions": [
                "action 1 à effectuer après cet accident",
                "action 2",
                "action 3"
              ],
              "diagram": "schéma ASCII montrant les positions des véhicules et le point d'impact. Utilise des flèches pour indiquer le sens de déplacement. Exemple:\\n   ↑ Sens de circulation\\n\\n [Véhicule A]\\n      |\\n  [IMPACT]\\n      |\\n [Véhicule B]"
            }

            Adapte le schéma au type d'accident détecté.
            Si un seul véhicule est visible, décris le véhicule B comme "Non identifié".
            Toutes les valeurs du JSON doivent être rédigées en français.

            Description de l'utilisateur : %s
            """;

    private final GeminiService geminiService;
    private final ObjectMapper objectMapper;

    public AccidentAnalysisService(GeminiService geminiService, ObjectMapper objectMapper) {
        this.geminiService = geminiService;
        this.objectMapper = objectMapper;
    }

    public AccidentReportResponse analyze(MultipartFile image, String description) throws Exception {
        // Read image bytes
        byte[] imageBytes = image.getBytes();
        if (imageBytes.length == 0) {
            throw new IllegalArgumentException("Uploaded image is empty.");
        }

        // Detect MIME type safely
        String mimeType = detectMimeType(imageBytes, image.getContentType());
        log.debug("Detected MIME type: {}", mimeType);

        // Build prompt
        String prompt = String.format(PROMPT_TEMPLATE, description);

        // Call Gemini — fallback to mock if quota/API unavailable
        String rawJson;
        try {
            rawJson = geminiService.analyzeImage(imageBytes, mimeType, prompt);
        } catch (Exception ex) {
            log.warn("Gemini API unavailable ({}), falling back to mock report.", ex.getMessage());
            return buildMockReport(description);
        }

        // Parse Gemini's JSON response
        try {
            String cleanJson = stripMarkdownFences(rawJson);
            return objectMapper.readValue(cleanJson, AccidentReportResponse.class);
        } catch (Exception ex) {
            log.error("Failed to parse Gemini JSON response: {}", rawJson, ex);
            log.warn("Falling back to mock report.");
            return buildMockReport(description);
        }
    }

    /**
     * Returns a realistic mock report for demo purposes when Gemini is unavailable.
     */
    private AccidentReportResponse buildMockReport(String description) {
        AccidentReportResponse report = new AccidentReportResponse();
        report.setTypeAccident("Choc latéral");
        report.setSeverity("MODÉRÉ");
        report.setDescription(
                "Le véhicule A circulait vers le nord sur la voie principale lorsque le véhicule B " +
                "a brûlé un feu rouge venant de l'est et l'a percuté sur le côté gauche au carrefour. " +
                "Les deux véhicules ont subi des dégâts importants. Aucun blessé signalé sur les lieux."
        );
        report.setWeatherConditions("Ciel dégagé / Ensoleillé");
        report.setRoadConditions("Chaussée sèche");
        report.setRecommendedActions(java.util.List.of(
                "Échanger les coordonnées et informations d'assurance avec l'autre conducteur",
                "Photographier les deux véhicules et la scène de l'accident",
                "Déposer un procès-verbal de police si les dégâts dépassent 1 000 €",
                "Déclarer le sinistre à votre assurance dans les 5 jours ouvrés",
                "Consulter un médecin même sans douleur apparente — le coup du lapin peut apparaître plus tard"
        ));

        com.snapconstat.dto.VehicleInfo vehicleA = new com.snapconstat.dto.VehicleInfo();
        vehicleA.setType("Berline");
        vehicleA.setColor("Blanc");
        vehicleA.setPosition("Circulait vers le nord, arrêté au carrefour");
        vehicleA.setDamage("Portière avant gauche et portière arrière très enfoncées, rétroviseur cassé");

        com.snapconstat.dto.VehicleInfo vehicleB = new com.snapconstat.dto.VehicleInfo();
        vehicleB.setType("SUV");
        vehicleB.setColor("Bleu foncé");
        vehicleB.setPosition("Venait de l'est, a brûlé le feu rouge");
        vehicleB.setDamage("Pare-chocs avant détruit, capot froissé, airbags déclenchés");

        report.setVehicleA(vehicleA);
        report.setVehicleB(vehicleB);

        report.setDiagram("""
                        N
                        ↑
                        |
                  [Véhicule A]   ← Berline Blanche
                  (direction Nord)
                        |
                ════════╬════════  ← Carrefour
                  [POINT D'IMPACT]
                        |
                        |
                [Véhicule B] →  ← SUV Bleu foncé (venant de l'Ouest)
                """);

        return report;
    }

    /**
     * Detects MIME type by inspecting magic bytes (more reliable than trusting the client).
     */
    private String detectMimeType(byte[] bytes, String fallback) {
        if (bytes.length >= 2 && bytes[0] == (byte) 0xFF && bytes[1] == (byte) 0xD8) {
            return "image/jpeg";
        }
        if (bytes.length >= 4
                && bytes[0] == (byte) 0x89
                && bytes[1] == (byte) 0x50
                && bytes[2] == (byte) 0x4E
                && bytes[3] == (byte) 0x47) {
            return "image/png";
        }
        if (bytes.length >= 4
                && bytes[0] == (byte) 0x47
                && bytes[1] == (byte) 0x49
                && bytes[2] == (byte) 0x46) {
            return "image/gif";
        }
        // Fallback to what the browser reports
        return fallback != null ? fallback : "image/jpeg";
    }

    /**
     * Strips ```json ... ``` or ``` ... ``` fences if Gemini adds them despite responseMimeType.
     */
    private String stripMarkdownFences(String text) {
        if (text == null) return "";
        String trimmed = text.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline != -1) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.lastIndexOf("```")).trim();
            }
        }
        return trimmed;
    }
}
