# SnapConstat

**Prototype d'un constat amiable intelligent propulsé par l'IA**

SnapConstat est une application web qui digitalise et automatise le remplissage du constat amiable européen d'accident automobile. En uploadant simplement des photos de l'accident, l'IA (Google Gemini) analyse la scène, identifie les vehicules, detecte les degats et pre-remplit automatiquement l'integralite du formulaire officiel.

---

## Fonctionnalites

### Analyse IA des photos d'accident
- Upload de plusieurs photos (scene, vehicules, plaques, degats)
- Analyse multimodale via **Google Gemini 2.5 Flash**
- Extraction automatique : plaques d'immatriculation, marques, modeles
- Detection des zones de choc sur chaque vehicule
- Generation d'observations sur les degats visibles
- Classification automatique des circonstances (18 categories officielles europeennes)

### Scan OCR du permis de conduire
- Prise de photo du permis de conduire
- Extraction automatique : nom, prenom, date de naissance, numero de permis, date d'expiration
- Remplissage automatique des champs conducteur

### Geolocalisation automatique
- Detection GPS de la position de l'utilisateur
- Reverse geocoding via **(OpenStreetMap)** pour obtenir l'adresse complete
- Pre-remplissage du lieu de l'accident

### Dictee vocale
- Description de l'accident a la voix via **Web Speech API**
- Reconnaissance vocale en francais (fr-FR)

### Croquis automatique de l'accident
- Generation automatique du schema de l'accident sur Canvas
- 5 types de scenes : route droite, carrefour, rond-point, collision frontale, laterale
- Positionnement intelligent des vehicules selon le type d'accident
- Affichage de la signalisation detectee (feux rouges, panneaux stop, cedez-le-passage, passages pietons, limitation de vitesse, sens interdit)
- Possibilite de dessiner manuellement par-dessus

### Formulaire officiel complet
- Formulaire conforme au constat amiable europeen
- Zones de choc interactives (SVG cliquable sur le schema du vehicule)
- Signatures electroniques (Canvas tactile/souris)
- Validation des champs obligatoires
- Export PDF via impression navigateur

---

## Stack technique

| Composant | Technologie |
|-----------|------------|
| Backend | Java 17, Spring Boot 3.2.3 |
| Build | Maven |
| API IA | Google Gemini 2.5 Flash (Vision + Text) |
| Geolocalisation | Geolocation API + Nominatim (OpenStreetMap) |
| Dictee vocale | Web Speech API |
| Frontend | HTML5, CSS3, JavaScript (Vanilla) |
| Dessin | Canvas API |
| Serveur | Tomcat embarque (Spring Boot) |

---

## Architecture

```
src/
├── main/
│   ├── java/com/snapconstat/
│   │   ├── SnapConstatApplication.java        # Point d'entree
│   │   ├── config/
│   │   │   ├── AppConfig.java                 # RestTemplate + timeouts
│   │   │   └── CorsConfig.java                # Configuration CORS
│   │   ├── controller/
│   │   │   ├── AccidentController.java        # API analyse d'accident
│   │   │   └── ConstatController.java         # API constat (scan, auto-fill)
│   │   ├── service/
│   │   │   ├── GeminiService.java             # Communication avec Gemini API
│   │   │   ├── AccidentAnalysisService.java   # Analyse de scene d'accident
│   │   │   └── ConstatService.java            # Scan permis, circonstances, auto-fill
│   │   ├── dto/                               # Objets de transfert de donnees
│   │   └── exception/                         # Gestion d'erreurs globale
│   └── resources/
│       ├── application.properties             # Configuration
│       └── static/
│           ├── index.html                     # Page analyse rapide
│           ├── constat.html                   # Page constat amiable
│           ├── login.html                     # Authentification (mock)
│           ├── css/
│           │   ├── style.css                  # Styles page analyse
│           │   └── constat.css                # Styles page constat
│           └── js/
│               ├── app.js                     # Logique page analyse
│               ├── constat.js                 # Logique page constat
│               └── auth.js                    # Authentification mock
```

---

## Endpoints API

| Methode | Endpoint | Description |
|---------|----------|-------------|
| `POST` | `/api/accident/analyze` | Analyse une photo d'accident + description |
| `GET` | `/api/accident/health` | Health check |
| `POST` | `/api/constat/scan-license` | Extraction OCR d'un permis de conduire |
| `POST` | `/api/constat/auto-fill` | Pre-remplissage du constat depuis N photos |
| `POST` | `/api/constat/analyze-circumstances` | Analyse des circonstances de l'accident |

---

## Pre-requis

- **Java 17** ou superieur
- **Maven 3.8+**
- **Cle API Google Gemini** ([Obtenir une cle](https://aistudio.google.com/app/apikey))

---

## Installation et lancement

### 1. Cloner le projet

```bash
git clone https://github.com/AnouarSafi/SnapConstat.git 
cd SnapConstat
```

### 2. Configurer la cle API Gemini

Ouvrir `src/main/resources/application.properties` et renseigner votre cle :

```properties
gemini.api.key=VOTRE_CLE_API_GEMINI
```

Ou bien definir une variable d'environnement :

```properties
gemini.api.key=${GEMINI_API_KEY}
```

```bash
# Linux/Mac
export GEMINI_API_KEY=votre_cle_ici

# Windows PowerShell
$env:GEMINI_API_KEY="votre_cle_ici"
```

### 3. Lancer l'application

```bash
mvn spring-boot:run
```

### 4. Acceder a l'application

Ouvrir le navigateur a l'adresse : **http://localhost:8080**

---

## Utilisation

### Parcours utilisateur complet

**Etape 1 — Connexion**
- Acceder a `http://localhost:8080/login.html`
- Comptes de test disponibles :
  - `conducteurA@test.com` / `test123`
  - `conducteurB@test.com` / `test123`

**Etape 2 — Preparation du constat** (`/constat.html`)
- Scanner le permis de conduire (bouton "Scanner permis") → l'IA extrait les informations
- Uploader les photos de l'accident (glisser-deposer ou selection de fichiers)
- Cliquer sur "Detecter ma position" pour la geolocalisation automatique
- Optionnel : dicter la description de l'accident au microphone

**Etape 3 — Generation du constat**
- Cliquer sur "Generer le constat avec l'IA"
- L'IA analyse toutes les photos et pre-remplit automatiquement :
  - Informations vehicules (plaques, marques, modeles)
  - Zones de choc (selectionnees sur le schema SVG)
  - Circonstances (cases cochees automatiquement)
  - Observations (degats decrits pour chaque vehicule)
  - Croquis de l'accident (genere avec signalisation)

**Etape 4 — Verification et ajustement**
- Verifier les informations pre-remplies
- Corriger manuellement si necessaire
- Cliquer/toucher les zones de choc sur le schema du vehicule pour ajuster
- Dessiner sur le croquis si besoin

**Etape 5 — Signature et soumission**
- Signer dans les cadres de signature (souris ou ecran tactile)
- Cliquer sur "Confirmer et soumettre a l'assurance"
- Telecharger le PDF du constat

---

## Comment fonctionne l'IA

### Communication avec Gemini

L'application communique avec Google Gemini via l'API REST `generateContent`. Le flux est le suivant :

```
Photo(s) uploadee(s)
       │
       ▼
  Encodage Base64 des images
       │
       ▼
  Construction du payload JSON :
  {
    "contents": [{
      "parts": [
        { "inlineData": { "mimeType": "image/jpeg", "data": "base64..." } },
        { "text": "prompt en francais avec structure JSON attendue" }
      ]
    }],
    "generationConfig": {
      "temperature": 0.2,
      "responseMimeType": "application/json"
    }
  }
       │
       ▼
  POST → Gemini API
       │
       ▼
  Reponse JSON structuree → deserialisation Jackson → objet Java → renvoi au frontend
```

### Les 3 prompts utilises

1. **Scan permis** : "Analyse l'image du permis et extrais nom, prenom, date de naissance, numero..."
2. **Auto-fill constat** : "Analyse TOUTES les photos et extrais plaques, marques, degats, circonstances, observations..."
3. **Circonstances** : "Classe l'accident dans les 18 categories officielles du constat europeen"

### Generation du croquis

Le croquis est genere **cote client** sur un `<canvas>` HTML5 :

1. L'IA analyse la description et identifie le type d'accident
2. Le code detecte des mots-cles (carrefour, rond-point, frontal, arriere...)
3. La route appropriee est dessinee (droite, intersection, rond-point)
4. Les vehicules A (bleu) et B (rouge) sont places selon le scenario
5. Le point de collision est marque
6. La signalisation est ajoutee en detectant les mots-cles dans la description (feu rouge, stop, cedez-le-passage...)

---

## Limites du prototype

- **Authentification simulee** : systeme mock avec `sessionStorage`, pas de vrai systeme d'auth
- **Pas de base de donnees** : les constats ne sont pas persistes cote serveur
- **Quota API Gemini** : le tier gratuit est limite a ~20 requetes/jour par modele
- **Soumission simulee** : le bouton "soumettre a l'assurance" genere une reference locale, pas d'envoi reel
- **PDF via impression** : export PDF via `window.print()`, pas de generation PDF cote serveur


