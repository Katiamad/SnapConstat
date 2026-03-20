package com.snapconstat.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.snapconstat.dto.CircumstancesRequest;
import com.snapconstat.dto.CircumstancesResult;
import com.snapconstat.dto.ConstatData;
import com.snapconstat.dto.LicenseInfo;
import com.snapconstat.exception.GeminiApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;

@Service
public class ConstatService {

    private static final Logger log = LoggerFactory.getLogger(ConstatService.class);

    private static final String LICENSE_PROMPT = """
            Tu es un assistant qui extrait les informations d'un permis de conduire.
            Analyse l'image et retourne UNIQUEMENT un objet JSON valide (sans markdown) avec ces champs exactement :
            {
              "nom": "NOM EN MAJUSCULES",
              "prenom": "Prénom",
              "dateNaissance": "JJ/MM/AAAA",
              "numeroPermis": "numéro du permis",
              "dateDelivrance": "JJ/MM/AAAA",
              "dateExpiration": "JJ/MM/AAAA",
              "adresse": "adresse complète si lisible, sinon null"
            }
            Si un champ n'est pas lisible sur l'image, mets null.
            """;

    private static final String CIRCUMSTANCES_PROMPT = """
            Tu es un expert en accidents de la route et en droit des assurances.
            Voici la description d'un accident : "%s"

            Parmi les 18 circonstances officielles du constat amiable européen ci-dessous,
            indique lesquelles s'appliquent au conducteur A et au conducteur B.

            Liste officielle des 18 circonstances :
            1. En stationnement / à l'arrêt
            2. Quittait un stationnement / ouvrait une portière
            3. S'engageait dans un parking / lieu privé / chemin de terre
            4. Sortait d'un parking / lieu privé / chemin de terre
            5. S'engageait dans une place ronde (rond-point)
            6. Roulait sur une place ronde (rond-point)
            7. Heurtait l'arrière d'un autre véhicule allant dans le même sens et sur la même file
            8. Roulait dans le même sens mais sur une file différente
            9. Changeait de file
            10. Doublait
            11. Virait à droite
            12. Virait à gauche
            13. Reculait
            14. Empiétait sur la voie réservée à la circulation en sens inverse
            15. Venait de droite (à un carrefour)
            16. N'avait pas respecté le signal de priorité / feu rouge
            17. Le conducteur était sous l'influence de l'alcool / d'un stupéfiant
            18. N'avait pas observé les distances de sécurité

            Retourne UNIQUEMENT un JSON valide (sans markdown) :
            {
              "conducteurA": [numéros des circonstances applicables à A],
              "conducteurB": [numéros des circonstances applicables à B],
              "explication": "explication courte et objective en 2-3 phrases"
            }
            """;

    private final GeminiService geminiService;
    private final ObjectMapper objectMapper;

    public ConstatService(GeminiService geminiService, ObjectMapper objectMapper) {
        this.geminiService = geminiService;
        this.objectMapper = objectMapper;
    }

    public LicenseInfo scanLicense(MultipartFile image) throws Exception {
        byte[] bytes = image.getBytes();
        String mimeType = detectMime(bytes, image.getContentType());

        String raw = geminiService.analyzeImage(bytes, mimeType, LICENSE_PROMPT);
        try {
            return objectMapper.readValue(clean(raw), LicenseInfo.class);
        } catch (Exception e) {
            log.error("Failed to parse license JSON: {}", raw, e);
            throw new GeminiApiException("Impossible d'extraire les informations du permis.");
        }
    }

    public CircumstancesResult analyzeCircumstances(CircumstancesRequest req) throws Exception {
        String prompt = String.format(CIRCUMSTANCES_PROMPT, req.getDescription());

        // Send a 1x1 transparent PNG as dummy image (Gemini requires image for multimodal)
        byte[] dummy = new byte[]{
            (byte)0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,0x00,0x00,0x00,0x0D,
            0x49,0x48,0x44,0x52,0x00,0x00,0x00,0x01,0x00,0x00,0x00,0x01,0x08,
            0x02,0x00,0x00,0x00,(byte)0x90,0x77,0x53,(byte)0xDE,0x00,0x00,0x00,0x0C,
            0x49,0x44,0x41,0x54,0x08,(byte)0xD7,0x63,(byte)0xF8,(byte)0xFF,(byte)0xFF,0x3F,0x00,
            0x05,(byte)0xFE,0x02,(byte)0xFE,(byte)0xDC,(byte)0xCC,0x59,(byte)0xE7,0x00,0x00,0x00,0x00,
            0x49,0x45,0x4E,0x44,(byte)0xAE,0x42,0x60,(byte)0x82
        };

        String raw = geminiService.analyzeImage(dummy, "image/png", prompt);
        try {
            return objectMapper.readValue(clean(raw), CircumstancesResult.class);
        } catch (Exception e) {
            log.error("Failed to parse circumstances JSON: {}", raw, e);
            throw new GeminiApiException("Impossible d'analyser les circonstances.");
        }
    }

    private static final String AUTO_FILL_PROMPT = """
            Tu es un expert en accidents de la route et en documents d'assurance.
            Analyse TOUTES les photos fournies (scène d'accident, plaques d'immatriculation, permis de conduire, cartes vertes, carte grise).
            Extrait le maximum d'informations visibles et retourne UNIQUEMENT un objet JSON valide (sans markdown) avec cette structure exacte :
            {
              "date": "YYYY-MM-DD ou null",
              "heure": "HH:MM ou null",
              "pays": "pays de l'accident ou null",
              "lieu": "adresse/lieu de l'accident ou null",
              "blesses": "oui ou non ou null",
              "degatsMateriels": "oui ou non ou null",
              "temoins": "noms et adresses des témoins visibles ou null",
              "assureA": {
                "nom": null, "prenom": null, "adresse": null, "telephone": null, "email": null
              },
              "vehiculeA": {
                "immatriculation": "plaque visible du véhicule A ou null",
                "marque": "marque du véhicule A ou null",
                "modele": "modèle du véhicule A ou null",
                "pays": "pays d'immatriculation ou null"
              },
              "assuranceA": {
                "societe": null, "numeroContrat": null, "carteVerte": null,
                "validiteDebut": null, "validiteFin": null, "agence": null
              },
              "conducteurA": {
                "nom": null, "prenom": null, "adresse": null, "telephone": null,
                "dateNaissance": null, "numeroPermis": null, "permisCategorie": null, "permisExpiration": null
              },
              "circonstancesA": [],
              "zonesChocA": [],
              "observationsA": "observations sur l'état du véhicule A et les dégâts visibles ou null",
              "assureB": {
                "nom": null, "prenom": null, "adresse": null, "telephone": null, "email": null
              },
              "vehiculeB": {
                "immatriculation": "plaque visible du véhicule B ou null",
                "marque": "marque du véhicule B ou null",
                "modele": "modèle du véhicule B ou null",
                "pays": "pays d'immatriculation ou null"
              },
              "assuranceB": {
                "societe": null, "numeroContrat": null, "carteVerte": null,
                "validiteDebut": null, "validiteFin": null, "agence": null
              },
              "conducteurB": {
                "nom": null, "prenom": null, "adresse": null, "telephone": null,
                "dateNaissance": null, "numeroPermis": null, "permisCategorie": null, "permisExpiration": null
              },
              "circonstancesB": [],
              "zonesChocB": [],
              "observationsB": "observations sur l'état du véhicule B et les dégâts visibles ou null",
              "pointChoc": "description brève du point de choc ou null",
              "description": "description objective de l'accident en 2-3 phrases basée sur les photos"
            }

            Pour circonstancesA et circonstancesB : utilise les numéros des circonstances officielles (1-18) :
            1=En stationnement/arrêt, 2=Quittait stationnement/portière, 3=Entrait parking/privé,
            4=Sortait parking/privé, 5=S'engageait rond-point, 6=Roulait rond-point,
            7=Heurtait arrière même file, 8=Même sens file différente, 9=Changeait de file,
            10=Doublait, 11=Virait droite, 12=Virait gauche, 13=Reculait,
            14=Empiétait voie inverse, 15=Venait de droite carrefour,
            16=Non-respect priorité/feu, 17=Alcool/stupéfiant, 18=Non-respect distances

            Pour zonesChocA et zonesChocB : utilise ces valeurs : "avant", "avant-gauche", "avant-droit",
            "arrière", "arrière-gauche", "arrière-droit", "côté-gauche", "côté-droit", "toit"

            Pour observationsA et observationsB : décris les dégâts visibles sur chaque véhicule (bosses, rayures, vitres brisées, phares cassés, pare-chocs enfoncé, etc.) et toute observation pertinente. Exemple : "Pare-chocs arrière enfoncé, feu arrière gauche cassé, rayures sur l'aile gauche."

            Si une information n'est pas visible, mets null. Ne devine pas, extrait seulement ce qui est clairement visible.
            """;

    public ConstatData autoFill(List<MultipartFile> images) throws Exception {
        List<byte[]> bytesList = new ArrayList<>();
        List<String> mimeTypes = new ArrayList<>();

        for (MultipartFile img : images) {
            byte[] bytes = img.getBytes();
            bytesList.add(bytes);
            mimeTypes.add(detectMime(bytes, img.getContentType()));
        }

        String raw = geminiService.analyzeMultipleImages(bytesList, mimeTypes, AUTO_FILL_PROMPT);
        try {
            return objectMapper.readValue(clean(raw), ConstatData.class);
        } catch (Exception e) {
            log.error("Failed to parse auto-fill JSON: {}", raw, e);
            throw new GeminiApiException("Impossible d'analyser les photos pour le constat.");
        }
    }

    private String detectMime(byte[] b, String fallback) {
        if (b.length >= 2 && b[0] == (byte)0xFF && b[1] == (byte)0xD8) return "image/jpeg";
        if (b.length >= 4 && b[0] == (byte)0x89 && b[1] == 0x50) return "image/png";
        return fallback != null ? fallback : "image/jpeg";
    }

    private String clean(String text) {
        if (text == null) return "{}";
        String t = text.trim();
        if (t.startsWith("```")) {
            int nl = t.indexOf('\n');
            if (nl != -1) t = t.substring(nl + 1);
            if (t.endsWith("```")) t = t.substring(0, t.lastIndexOf("```")).trim();
        }
        return t;
    }
}
