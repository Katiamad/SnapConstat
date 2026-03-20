/* ============================================================
   SnapConstat — Constat Amiable Logic
   ============================================================ */

const CIRCUMSTANCES = [
    "En stationnement / à l'arrêt",
    "Quittait un stationnement / ouvrait une portière",
    "S'engageait dans un parking / lieu privé / chemin de terre",
    "Sortait d'un parking / lieu privé / chemin de terre",
    "S'engageait dans une place ronde (rond-point)",
    "Roulait sur une place ronde (rond-point)",
    "Heurtait l'arrière d'un autre véhicule allant dans le même sens et sur la même file",
    "Roulait dans le même sens mais sur une file différente",
    "Changeait de file",
    "Doublait",
    "Virait à droite",
    "Virait à gauche",
    "Reculait",
    "Empiétait sur la voie réservée à la circulation en sens inverse",
    "Venait de droite (à un carrefour)",
    "N'avait pas respecté le signal de priorité / feu rouge",
    "Le conducteur était sous l'influence de l'alcool / d'un stupéfiant",
    "N'avait pas observé les distances de sécurité"
];

// ── Auth ──
const user = requireAuth();
document.getElementById('userPill').textContent = `${user.prenom} ${user.nom}`;
document.getElementById('userPill').className = `user-pill ${user.role.toLowerCase()}`;

// ── Date / heure ──
const now = new Date();
document.getElementById('accidentDate').value = now.toISOString().split('T')[0];
document.getElementById('accidentTime').value = now.toTimeString().slice(0, 5);

// ── Phase 1 state ──
let scannedLicenseA = null;
let scannedLicenseB = null;
let selectedFiles   = [];
let aiAccidentType  = '';  // used by croquis generator

// ══════════════════════════════════════════════
//  PHASE 1 — Géolocalisation
// ══════════════════════════════════════════════

async function detectLocation() {
    const status = document.getElementById('locStatus');
    if (!navigator.geolocation) { status.textContent = 'Non supporté'; return; }
    status.textContent = '📡 Localisation…';
    navigator.geolocation.getCurrentPosition(async pos => {
        try {
            const { latitude, longitude } = pos.coords;
            const resp = await fetch(
                `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
                { headers: { 'Accept-Language': 'fr' } }
            );
            const data = await resp.json();
            const addr = data.address;
            const lieu = [addr.road, addr.house_number, addr.postcode, addr.city || addr.town || addr.village]
                .filter(Boolean).join(' ');
            document.getElementById('prepLieu').value = lieu;
            document.getElementById('accidentLieu').value = lieu;
            status.textContent = '✓ Position détectée';
        } catch { status.textContent = '✗ Erreur geocoding'; }
    }, () => { status.textContent = '✗ Accès refusé'; });
}

// ══════════════════════════════════════════════
//  PHASE 1 — Scan permis
// ══════════════════════════════════════════════

['A', 'B'].forEach(driver => {
    document.getElementById(`licenseInput${driver}`).addEventListener('change', function () {
        if (!this.files[0]) return;
        scanLicensePhase1(driver, this.files[0]);
        this.value = '';
    });
});

async function scanLicensePhase1(driver, file) {
    const status  = document.getElementById(`licenseScanStatus${driver}`);
    const preview = document.getElementById(`licensePreview${driver}`);
    status.innerHTML = '<span style="color:#7c3aed">⏳ Analyse du permis…</span>';

    const reader = new FileReader();
    reader.onload = e => { preview.innerHTML = `<img src="${e.target.result}" alt="Permis ${driver}">`; };
    reader.readAsDataURL(file);

    const formData = new FormData();
    formData.append('image', file);
    try {
        const resp = await fetch('/api/constat/scan-license', { method: 'POST', body: formData });
        if (!resp.ok) throw new Error();
        const info = await resp.json();
        if (driver === 'A') scannedLicenseA = info;
        else               scannedLicenseB = info;
        const name = [info.prenom, info.nom].filter(Boolean).join(' ') || '—';
        status.innerHTML = `<span style="color:#059669">✓ ${name}</span>`;
        showToast(`Permis ${driver} scanné ✓`, 'success');
    } catch {
        status.innerHTML = '<span style="color:#dc2626">✗ Échec — vérifiez la photo</span>';
        showToast(`Échec scan permis ${driver}`, 'error');
    }
}

// ══════════════════════════════════════════════
//  PHASE 1 — Photos accident
// ══════════════════════════════════════════════

const dropZone    = document.getElementById('dropZone');
const photoInput  = document.getElementById('photoUpload');
const previewGrid = document.getElementById('previewGrid');

dropZone.addEventListener('click',     () => photoInput.click());
dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave',   () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', e => {
    e.preventDefault(); dropZone.classList.remove('drag-over');
    addFiles([...e.dataTransfer.files]);
});
photoInput.addEventListener('change', () => { addFiles([...photoInput.files]); photoInput.value = ''; });

function addFiles(files) {
    files.filter(f => f.type.startsWith('image/')).forEach(file => {
        selectedFiles.push(file);
        const idx = selectedFiles.length - 1;
        const reader = new FileReader();
        reader.onload = e => {
            const item = document.createElement('div');
            item.className = 'preview-item';
            item.innerHTML = `<img src="${e.target.result}" alt="photo">
                <button class="preview-remove" onclick="removeFile(${idx},this.parentElement)">✕</button>`;
            previewGrid.appendChild(item);
        };
        reader.readAsDataURL(file);
    });
}

function removeFile(idx, el) { selectedFiles.splice(idx, 1); el.remove(); }

// ══════════════════════════════════════════════
//  PHASE 1 — Dictée vocale
// ══════════════════════════════════════════════

let recognition = null, isRecording = false;

function toggleVoice() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        showToast('Dictée non supportée — utilisez Chrome', 'error'); return;
    }
    if (isRecording) { recognition.stop(); return; }

    const inPhase1 = !document.getElementById('constatPhase') ||
                      document.getElementById('constatPhase').classList.contains('hidden');
    const targetId = inPhase1 ? 'prepDescription' : 'accidentDescription';
    const statusId = inPhase1 ? 'voiceStatus' : 'voiceStatusForm';
    const btnId    = inPhase1 ? 'btnVoicePrep' : 'btnVoice';

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.lang = 'fr-FR';
    recognition.continuous = true;
    recognition.interimResults = true;

    const textarea = document.getElementById(targetId);
    const baseText = textarea.value;

    recognition.onstart = () => {
        isRecording = true;
        const btn = document.getElementById(btnId);
        if (btn) { btn.textContent = '⏹ Arrêter'; btn.classList.add('recording'); }
        const s = document.getElementById(statusId);
        if (s) s.textContent = '🔴 Écoute…';
    };
    recognition.onresult = event => {
        let interim = '', final = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const t = event.results[i][0].transcript;
            if (event.results[i].isFinal) final += t + ' ';
            else interim += t;
        }
        textarea.value = baseText + final;
        const s = document.getElementById(statusId);
        if (s && interim) s.textContent = '💬 ' + interim;
    };
    recognition.onerror = () => { showToast('Erreur micro', 'error'); stopVoice(btnId, statusId); };
    recognition.onend   = () => stopVoice(btnId, statusId);
    recognition.start();
}

function stopVoice(btnId, statusId) {
    isRecording = false;
    const btn = document.getElementById(btnId || 'btnVoicePrep');
    if (btn) { btn.textContent = '🎤 Dicter'; btn.classList.remove('recording'); }
    const s = document.getElementById(statusId || 'voiceStatus');
    if (s) s.textContent = '';
}

// ══════════════════════════════════════════════
//  PHASE 1 → 2 : AI auto-fill
// ══════════════════════════════════════════════

async function runAutoFill() {
    document.getElementById('uploadPhase').classList.add('hidden');
    document.getElementById('constatPhase').classList.remove('hidden');
    document.getElementById('loadingOverlay').classList.remove('hidden');

    // Copy description and location from phase 1
    const prepDesc = document.getElementById('prepDescription').value.trim();
    const prepLieu = document.getElementById('prepLieu').value.trim();
    if (prepDesc) document.getElementById('accidentDescription').value = prepDesc;
    if (prepLieu) document.getElementById('accidentLieu').value = prepLieu;

    // Fill authenticated user's own fields immediately from account data
    fillAuthUserFields();

    // Apply scanned licenses
    if (scannedLicenseA) applyLicenseToForm('a', scannedLicenseA);
    if (scannedLicenseB) applyLicenseToForm('b', scannedLicenseB);

    if (selectedFiles.length === 0) {
        document.getElementById('loadingOverlay').classList.add('hidden');
        if (!prepDesc && !scannedLicenseA && !scannedLicenseB) {
            showDataWarning();
        }
        showToast('Constat prêt — complétez les champs manquants', '');
        return;
    }

    const formData = new FormData();
    selectedFiles.forEach(f => formData.append('images', f));

    try {
        const resp = await fetch('/api/constat/auto-fill', { method: 'POST', body: formData });
        if (!resp.ok) throw new Error('Erreur serveur');
        const data = await resp.json();
        fillForm(data);

        // Detect if AI got little info (photos unclear)
        const filledCount = countFilledFields(data);
        if (filledCount < 4) showDataWarning();
        else showToast("Constat rempli par l'IA ✓", 'success');
    } catch (err) {
        showDataWarning();
        showToast('Analyse IA échouée — remplissez manuellement', 'error');
    } finally {
        document.getElementById('loadingOverlay').classList.add('hidden');
    }
}

function countFilledFields(d) {
    let c = 0;
    if (d.vehiculeA?.immatriculation) c++;
    if (d.vehiculeB?.immatriculation) c++;
    if (d.conducteurA?.nom) c++;
    if (d.conducteurB?.nom) c++;
    if (d.description) c++;
    if (d.lieu) c++;
    return c;
}

function showDataWarning() {
    document.getElementById('dataWarning').classList.remove('hidden');
}

function goBackToUpload() {
    document.getElementById('constatPhase').classList.add('hidden');
    document.getElementById('uploadPhase').classList.remove('hidden');
}

// ── Fill authenticated user's fields from account ──
function fillAuthUserFields() {
    const d = user.role.toLowerCase();
    fill(`${d}Nom`,       user.nom);
    fill(`${d}Prenom`,    user.prenom);
    fill(`${d}Adresse`,   user.adresse   || '');
    fill(`${d}Tel`,       user.telephone || '');
    fill(`${d}Assurance`, user.assurance || '');
    fill(`${d}Contrat`,   user.contrat   || '');
    fill(`${d}Immat`,     user.immat     || '');
    fill(`${d}Marque`,    user.marque    || '');
    fill(`${d}Modele`,    user.modele    || '');
    // Conductor name from account
    fill(`${d}ConducteurNom`,    user.nom);
    fill(`${d}ConducteurPrenom`, user.prenom);
    fill(`${d}ConducteurAdresse`,user.adresse   || '');
    fill(`${d}ConducteurTel`,    user.telephone || '');
}

// ── Fill form with AI result ──
function fill(id, value) {
    const el = document.getElementById(id);
    if (!el || value == null || value === '') return;
    if (el.readOnly && el.value) return; // don't overwrite readonly already-filled
    el.value = value;
    el.classList.remove('field-error');
}

function fillForm(d) {
    if (d.date)  fill('accidentDate', d.date);
    if (d.heure) fill('accidentTime', d.heure);
    fill('accidentPays', d.pays);
    // lieu: only if not already set from phase 1
    if (!document.getElementById('accidentLieu').value) fill('accidentLieu', d.lieu);
    fill('accidentTemoins', d.temoins);
    if (d.blesses)         document.getElementById('accidentBlesses').value = d.blesses;
    if (d.degatsMateriels) document.getElementById('accidentDegats').value  = d.degatsMateriels;

    const prepDesc = document.getElementById('prepDescription').value.trim();
    if (!prepDesc && d.description) fill('accidentDescription', d.description);

    // Vehicle A (non-readonly)
    if (d.vehiculeA) {
        fill('aImmat', d.vehiculeA.immatriculation);
        fill('aMarque', d.vehiculeA.marque);
        fill('aModele', d.vehiculeA.modele);
        fill('aPays',   d.vehiculeA.pays);
    }
    if (d.assuranceA) {
        fill('aCarteVerte',   d.assuranceA.carteVerte);
        fill('aValiditeDebut',d.assuranceA.validiteDebut);
        fill('aValiditeFin',  d.assuranceA.validiteFin);
        fill('aAgence',       d.assuranceA.agence);
        // Only fill if auth didn't fill these
        fill('aAssurance', d.assuranceA.societe);
        fill('aContrat',   d.assuranceA.numeroContrat);
    }
    if (d.conducteurA && !scannedLicenseA) applyLicenseDataToForm('a', d.conducteurA);
    if (d.circonstancesA) setCircumstances('A', d.circonstancesA);
    if (d.zonesChocA?.length) autoSelectDamageZones('carA', 'aDamageLegend', d.zonesChocA);
    fill('aObservations', d.observationsA);

    // Assuré B (not pre-filled from auth)
    if (d.assureB) {
        fill('bNom',    d.assureB.nom);
        fill('bPrenom', d.assureB.prenom);
        fill('bAdresse',d.assureB.adresse);
        fill('bTel',    d.assureB.telephone);
    }
    if (d.vehiculeB) {
        fill('bImmat',  d.vehiculeB.immatriculation);
        fill('bMarque', d.vehiculeB.marque);
        fill('bModele', d.vehiculeB.modele);
        fill('bPays',   d.vehiculeB.pays);
    }
    if (d.assuranceB) {
        fill('bAssurance',    d.assuranceB.societe);
        fill('bContrat',      d.assuranceB.numeroContrat);
        fill('bCarteVerte',   d.assuranceB.carteVerte);
        fill('bValiditeDebut',d.assuranceB.validiteDebut);
        fill('bValiditeFin',  d.assuranceB.validiteFin);
        fill('bAgence',       d.assuranceB.agence);
    }
    if (d.conducteurB && !scannedLicenseB) applyLicenseDataToForm('b', d.conducteurB);
    if (d.circonstancesB) setCircumstances('B', d.circonstancesB);
    if (d.zonesChocB?.length) autoSelectDamageZones('carB', 'bDamageLegend', d.zonesChocB);
    fill('bObservations', d.observationsB);

    // Store accident type for croquis
    aiAccidentType = d.description || '';
}

function applyLicenseToForm(d, info) {
    if (info.nom)            fill(`${d}ConducteurNom`,    info.nom);
    if (info.prenom)         fill(`${d}ConducteurPrenom`, info.prenom);
    if (info.adresse)        fill(`${d}ConducteurAdresse`,info.adresse);
    if (info.dateNaissance)  fill(`${d}DateNaiss`,        isoDate(info.dateNaissance));
    if (info.numeroPermis)   fill(`${d}Permis`,           info.numeroPermis);
    if (info.dateExpiration) fill(`${d}PermisExp`,        isoDate(info.dateExpiration));
}

function applyLicenseDataToForm(d, c) {
    if (c.nom)             fill(`${d}ConducteurNom`,    c.nom);
    if (c.prenom)          fill(`${d}ConducteurPrenom`, c.prenom);
    if (c.adresse)         fill(`${d}ConducteurAdresse`,c.adresse);
    if (c.telephone)       fill(`${d}ConducteurTel`,    c.telephone);
    if (c.dateNaissance)   fill(`${d}DateNaiss`,        c.dateNaissance);
    if (c.numeroPermis)    fill(`${d}Permis`,           c.numeroPermis);
    if (c.permisCategorie) fill(`${d}PermisCat`,        c.permisCategorie);
    if (c.permisExpiration)fill(`${d}PermisExp`,        c.permisExpiration);
}

function isoDate(v) {
    const p = (v || '').split('/');
    return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : v;
}

// ── Form scan in Phase 2 ──
function triggerScanForm(d) { document.getElementById(`${d}ScanInput`).click(); }

['a', 'b'].forEach(d => {
    document.getElementById(`${d}ScanInput`).addEventListener('change', async function () {
        if (!this.files[0]) return;
        const status = document.getElementById(`${d}ScanStatus`);
        status.innerHTML = '<span style="color:#7c3aed">⏳</span>';
        const formData = new FormData();
        formData.append('image', this.files[0]);
        try {
            const resp = await fetch('/api/constat/scan-license', { method: 'POST', body: formData });
            if (!resp.ok) throw new Error();
            const info = await resp.json();
            applyLicenseToForm(d, info);
            status.innerHTML = '<span style="color:#059669">✓</span>';
            showToast(`Permis ${d.toUpperCase()} scanné ✓`, 'success');
        } catch {
            status.innerHTML = '<span style="color:#dc2626">✗</span>';
            showToast('Scan échoué', 'error');
        }
        this.value = '';
    });
});

// ══════════════════════════════════════════════
//  Validation & Submit
// ══════════════════════════════════════════════

// Fields always required
const REQUIRED_ALWAYS = [
    { id: 'accidentDate',     label: "Date de l'accident" },
    { id: 'accidentLieu',     label: "Lieu de l'accident" },
    { id: 'accidentBlesses',  label: 'Blessés ?' },
    { id: 'accidentDegats',   label: 'Dégâts matériels ?' },
    { id: 'aNom',             label: 'Nom assuré A' },
    { id: 'aPrenom',          label: 'Prénom assuré A' },
    { id: 'aConducteurNom',   label: 'Nom conducteur/impliqué A' },
    { id: 'aConducteurPrenom',label: 'Prénom conducteur/impliqué A' },
    { id: 'bNom',             label: 'Nom assuré / impliqué B' },
    { id: 'bPrenom',          label: 'Prénom assuré / impliqué B' },
    { id: 'bConducteurNom',   label: 'Nom conducteur/impliqué B' },
    { id: 'bConducteurPrenom',label: 'Prénom conducteur/impliqué B' },
    { id: 'accidentDescription', label: "Description de l'accident" },
];

// Fields required only for motorised vehicles (voiture, moto, camion)
const REQUIRED_VEHICLE_A = [
    { id: 'aImmat',    label: 'Immatriculation A' },
    { id: 'aMarque',   label: 'Marque véhicule A' },
    { id: 'aAssurance',label: 'Assurance A' },
    { id: 'aContrat',  label: 'N° contrat A' },
    { id: 'aDateNaiss',label: 'Date naissance conducteur A' },
    { id: 'aPermis',   label: 'N° permis A' },
];
const REQUIRED_VEHICLE_B = [
    { id: 'bImmat',    label: 'Immatriculation B' },
    { id: 'bMarque',   label: 'Marque véhicule B' },
    { id: 'bAssurance',label: 'Assurance B' },
    { id: 'bContrat',  label: 'N° contrat B' },
    { id: 'bDateNaiss',label: 'Date naissance conducteur B' },
    { id: 'bPermis',   label: 'N° permis B' },
];

// Types that require vehicle/insurance/license fields
const MOTORISED = ['voiture', 'moto', 'camion'];

function onTypeChange(side) {
    const type = document.querySelector(`input[name="type${side}"]:checked`)?.value || 'voiture';
    const d = side.toLowerCase();
    const motorised = MOTORISED.includes(type);
    const hasLicense = ['voiture', 'moto', 'camion'].includes(type);
    const needsInsurance = ['voiture', 'moto', 'camion'].includes(type);
    const needsVehicle = !['pieton'].includes(type); // vélo has vehicle but no insurance/license usually

    // Sections to show/hide
    const vehicleSection = document.getElementById(`section-vehicule-${d}`);
    const assuranceSection = document.getElementById(`section-assurance-${d}`);
    const permisSection = document.getElementById(`section-permis-${d}`);

    if (vehicleSection)  vehicleSection.classList.toggle('hidden-section', type === 'pieton');
    if (assuranceSection) assuranceSection.classList.toggle('hidden-section', !needsInsurance);
    if (permisSection)   permisSection.classList.toggle('hidden-section', type === 'pieton' || type === 'velo');

    // Update placeholders for non-vehicle participants
    const nomLabel   = document.querySelector(`label[for-hint="${d}ConducteurNom"]`);
    const participantTitle = document.getElementById(`section-conducteur-title-${d}`);
    if (participantTitle) {
        const titles = {
            voiture: `6. CONDUCTEUR ${side}`,
            moto:    `6. CONDUCTEUR ${side}`,
            camion:  `6. CONDUCTEUR ${side}`,
            velo:    `6. CYCLISTE ${side}`,
            pieton:  `6. PIÉTON ${side}`,
            autre:   `6. IMPLIQUÉ ${side}`,
        };
        participantTitle.textContent = titles[type] || `6. IMPLIQUÉ ${side}`;
    }
    // Column header label
    const colHeader = document.getElementById(`colHeader${side}`);
    if (colHeader) {
        const labels = {
            voiture: `VÉHICULE ${side}`,
            moto:    `MOTO ${side}`,
            camion:  `POIDS LOURD ${side}`,
            velo:    `VÉLO ${side}`,
            pieton:  `PIÉTON ${side}`,
            autre:   `IMPLIQUÉ ${side}`,
        };
        colHeader.textContent = labels[type] || `VÉHICULE ${side}`;
    }
}

function validateForm() {
    document.querySelectorAll('.field-error').forEach(el => el.classList.remove('field-error'));
    const banner = document.getElementById('validationBanner');
    banner.classList.add('hidden');

    const missing = [];
    const typeA = document.querySelector('input[name="typeA"]:checked')?.value || 'voiture';
    const typeB = document.querySelector('input[name="typeB"]:checked')?.value || 'voiture';

    const allRequired = [
        ...REQUIRED_ALWAYS,
        ...(MOTORISED.includes(typeA) ? REQUIRED_VEHICLE_A : []),
        ...(MOTORISED.includes(typeB) ? REQUIRED_VEHICLE_B : []),
    ];

    allRequired.forEach(({ id, label }) => {
        const el = document.getElementById(id);
        if (!el || el.closest('.hidden-section')) return; // skip hidden sections
        const val = el.value.trim();
        if (!val) {
            el.classList.add('field-error');
            missing.push(label);
        }
    });

    if (missing.length > 0) {
        document.getElementById('validationMsg').textContent = missing.join(' • ');
        banner.classList.remove('hidden');
        // Scroll to first error
        const first = document.querySelector('.field-error');
        if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
    }
    return true;
}

function submitConstat() {
    if (!validateForm()) {
        showToast('Veuillez remplir tous les champs obligatoires ✱', 'error');
        return;
    }

    // Mock submission — generate reference
    const ref = 'SC-' + Date.now().toString(36).toUpperCase();
    document.getElementById('constatRef').textContent = ref;
    document.getElementById('successModal').classList.remove('hidden');
}

// ══════════════════════════════════════════════
//  Circumstances
// ══════════════════════════════════════════════

(function buildCircRows() {
    const container = document.getElementById('circRows');
    CIRCUMSTANCES.forEach((text, i) => {
        const row = document.createElement('div');
        row.className = 'circ-row';
        row.innerHTML = `
            <div class="circ-cb" data-driver="A" data-idx="${i+1}" onclick="toggleCirc(this,'A')"></div>
            <div class="circ-row-text">${i+1}. ${text}</div>
            <div class="circ-cb" data-driver="B" data-idx="${i+1}" onclick="toggleCirc(this,'B')"></div>`;
        container.appendChild(row);
    });
})();

function toggleCirc(el, driver) {
    el.classList.toggle(driver === 'A' ? 'checked-a' : 'checked-b');
    updateCircCount();
}
function updateCircCount() {
    document.getElementById('circACount').textContent = document.querySelectorAll('.circ-cb.checked-a').length;
    document.getElementById('circBCount').textContent = document.querySelectorAll('.circ-cb.checked-b').length;
}
function setCircumstances(driver, numbers) {
    const cls = driver === 'A' ? 'checked-a' : 'checked-b';
    document.querySelectorAll(`.circ-cb[data-driver="${driver}"]`).forEach(cb => cb.classList.remove(cls));
    (numbers || []).forEach(n => {
        const cb = document.querySelector(`.circ-cb[data-driver="${driver}"][data-idx="${n}"]`);
        if (cb) cb.classList.add(cls);
    });
    updateCircCount();
}

async function analyzeCircumstances() {
    const description = document.getElementById('accidentDescription').value.trim();
    if (!description) { showToast("Remplissez d'abord la description", 'error'); return; }
    const btn = document.getElementById('btnAiCirc');
    btn.innerHTML = '⏳ Analyse…'; btn.disabled = true;
    try {
        const resp = await fetch('/api/constat/analyze-circumstances', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ description })
        });
        if (!resp.ok) throw new Error();
        const result = await resp.json();
        setCircumstances('A', result.conducteurA || []);
        setCircumstances('B', result.conducteurB || []);
        if (result.explication) {
            document.getElementById('aiExplanationText').textContent = result.explication;
            document.getElementById('aiExplanation').classList.remove('hidden');
        }
        showToast('Circonstances analysées ✓', 'success');
    } catch { showToast('Analyse échouée', 'error'); }
    finally { btn.innerHTML = '🤖 Ré-analyser'; btn.disabled = false; }
}

// ══════════════════════════════════════════════
//  Auto-select damage zones from AI
// ══════════════════════════════════════════════

function autoSelectDamageZones(svgId, legendId, zones) {
    const svgEl = document.getElementById(svgId);
    if (!svgEl || !zones?.length) return;

    const zoneMap = {
        'avant': 'avant', 'avant-gauche': 'avant-gauche', 'avant-droit': 'avant-droit',
        'arrière': 'arrière', 'arriere': 'arrière',
        'arrière-gauche': 'arrière-gauche', 'arriere-gauche': 'arrière-gauche',
        'arrière-droit': 'arrière-droit', 'arriere-droit': 'arrière-droit',
        'côté-gauche': 'côté-gauche', 'cote-gauche': 'côté-gauche', 'gauche': 'côté-gauche',
        'côté-droit': 'côté-droit', 'cote-droit': 'côté-droit', 'droit': 'côté-droit',
        'toit': 'toit'
    };

    zones.forEach(z => {
        const mapped = zoneMap[z.toLowerCase()] || z.toLowerCase();
        const zone = svgEl.querySelector(`.damage-zone[data-zone="${mapped}"]`);
        if (zone && !zone.classList.contains('selected')) zone.classList.add('selected');
    });

    const selected = [...svgEl.querySelectorAll('.damage-zone.selected')].map(z => z.dataset.zone);
    const legend = document.getElementById(legendId);
    if (legend) legend.textContent = selected.length ? selected.join(', ') : 'Aucune';
}

// ══════════════════════════════════════════════
//  Damage zones (click manual)
// ══════════════════════════════════════════════

['carA', 'carB'].forEach(svgId => {
    const legendId = svgId === 'carA' ? 'aDamageLegend' : 'bDamageLegend';
    document.getElementById(svgId).querySelectorAll('.damage-zone').forEach(zone => {
        zone.addEventListener('click', () => {
            zone.classList.toggle('selected');
            const selected = [...document.getElementById(svgId).querySelectorAll('.damage-zone.selected')]
                .map(z => z.dataset.zone);
            document.getElementById(legendId).textContent = selected.length ? selected.join(', ') : 'Aucune';
        });
    });
});

// ══════════════════════════════════════════════
//  Croquis — dessin amélioré
// ══════════════════════════════════════════════

function initCroquis() {
    const canvas = document.getElementById('croquis');
    const ctx    = canvas.getContext('2d');
    canvas.width  = canvas.offsetWidth || 300;
    canvas.height = 260;
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.lineCap = 'round';

    let drawing = false;
    const pos = e => {
        const r = canvas.getBoundingClientRect(), src = e.touches ? e.touches[0] : e;
        return { x: (src.clientX - r.left) * (canvas.width / r.width),
                 y: (src.clientY - r.top)  * (canvas.height / r.height) };
    };
    canvas.addEventListener('mousedown',  e => { drawing = true; ctx.beginPath(); const p = pos(e); ctx.moveTo(p.x, p.y); });
    canvas.addEventListener('mousemove',  e => { if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    canvas.addEventListener('mouseup',    () => drawing = false);
    canvas.addEventListener('mouseleave', () => drawing = false);
    canvas.addEventListener('touchstart', e => { e.preventDefault(); drawing = true; ctx.beginPath(); const p = pos(e); ctx.moveTo(p.x, p.y); }, { passive: false });
    canvas.addEventListener('touchmove',  e => { e.preventDefault(); if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }, { passive: false });
    canvas.addEventListener('touchend',   () => drawing = false);
}

function clearCroquis() {
    const c = document.getElementById('croquis');
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
}

async function generateCroquis() {
    const description = document.getElementById('accidentDescription').value.trim();
    if (!description) { showToast("Remplissez d'abord la description", 'error'); return; }

    const formData = new FormData();
    const blank = new Blob([new Uint8Array([
        0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,0x00,0x00,0x00,0x0D,
        0x49,0x48,0x44,0x52,0x00,0x00,0x00,0x01,0x00,0x00,0x00,0x01,
        0x08,0x02,0x00,0x00,0x00,0x90,0x77,0x53,0xDE,0x00,0x00,0x00,
        0x0C,0x49,0x44,0x41,0x54,0x08,0xD7,0x63,0xF8,0xFF,0xFF,0x3F,
        0x00,0x05,0xFE,0x02,0xFE,0xDC,0xCC,0x59,0xE7,0x00,0x00,0x00,
        0x00,0x49,0x45,0x4E,0x44,0xAE,0x42,0x60,0x82
    ])], { type: 'image/png' });
    formData.append('image', blank, 'blank.png');
    formData.append('description', description);

    try {
        const resp = await fetch('/api/accident/analyze', { method: 'POST', body: formData });
        if (!resp.ok) throw new Error();
        drawRoadScene(await resp.json(), description);
        showToast('Croquis généré ✓', 'success');
    } catch {
        // Draw from description alone
        drawRoadScene({ typeAccident: description }, description);
    }
}

function drawRoadScene(report, description) {
    const canvas = document.getElementById('croquis');
    const ctx    = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const type = ((report.typeAccident || '') + ' ' + (description || '')).toLowerCase();

    // ── Detect scenario ──
    let scenario = 'side'; // default
    if (type.includes('arrière') || type.includes('rear') || type.includes('meme sens')) scenario = 'rear';
    else if (type.includes('frontal') || type.includes('face') || type.includes('sens inverse')) scenario = 'frontal';
    else if (type.includes('carrefour') || type.includes('intersection') || type.includes('droite')) scenario = 'intersection';
    else if (type.includes('rond') || type.includes('giratoire')) scenario = 'roundabout';
    else if (type.includes('latéral') || type.includes('lateral') || type.includes('file')) scenario = 'side';

    // ── Draw road ──
    ctx.save();
    if (scenario === 'intersection') {
        drawIntersectionRoad(ctx, W, H);
    } else if (scenario === 'roundabout') {
        drawRoundaboutRoad(ctx, W, H);
    } else {
        drawStraightRoad(ctx, W, H, scenario);
    }

    // ── Draw cars & collision ──
    const colorA = '#1d4ed8', colorB = '#dc2626';
    switch (scenario) {
        case 'rear':
            drawCar(ctx, W/2, H/2 - 55, 0, colorA, 'A');
            drawCar(ctx, W/2, H/2 + 10, 0, colorB, 'B');
            drawArrow(ctx, W/2, H/2 - 15, 'up', colorB);
            drawCollision(ctx, W/2, H/2 - 28);
            break;
        case 'frontal':
            drawCar(ctx, W/2 - 50, H/2, Math.PI, colorA, 'A');
            drawCar(ctx, W/2 + 50, H/2, 0,       colorB, 'B');
            drawArrow(ctx, W/2 - 20, H/2, 'right', colorA);
            drawArrow(ctx, W/2 + 20, H/2, 'left',  colorB);
            drawCollision(ctx, W/2, H/2);
            break;
        case 'intersection':
            drawCar(ctx, W/2 - 55, H/2 + 10, Math.PI/2,  colorA, 'A');
            drawCar(ctx, W/2,      H/2 - 55,  0,           colorB, 'B');
            drawArrow(ctx, W/2 - 20, H/2, 'right', colorA);
            drawArrow(ctx, W/2, H/2 - 20, 'down', colorB);
            drawCollision(ctx, W/2 - 10, H/2 - 15);
            break;
        case 'roundabout':
            drawCar(ctx, W/2 + 70, H/2 - 20, Math.PI * 1.25, colorA, 'A');
            drawCar(ctx, W/2 + 20, H/2 - 75, Math.PI * 1.5,  colorB, 'B');
            drawCollision(ctx, W/2 + 40, H/2 - 45);
            break;
        default: // side / lane change
            drawCar(ctx, W/2 - 5, H/2 - 50, 0, colorA, 'A');
            drawCar(ctx, W/2 + 38, H/2 + 15, Math.PI * 0.1, colorB, 'B');
            drawArrow(ctx, W/2 + 15, H/2 - 20, 'left', colorB);
            drawCollision(ctx, W/2 + 18, H/2 - 18);
    }

    ctx.restore();

    // ── Draw signalisation from description ──
    drawSignalisation(ctx, W, H, description, scenario);

    // ── Legend ──
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.fillStyle = colorA; ctx.fillText('● Véhicule A', 6, H - 20);
    ctx.fillStyle = colorB; ctx.fillText('● Véhicule B', 6, H - 8);
    ctx.fillStyle = '#dc2626'; ctx.fillText('✕ = point de choc', W/2 - 40, H - 8);
}

function drawStraightRoad(ctx, W, H, scenario) {
    // Asphalt
    const roadX = scenario === 'frontal' ? W * 0.2 : W * 0.3;
    const roadW  = scenario === 'frontal' ? W * 0.6 : W * 0.4;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(roadX, 0, roadW, H);
    // Curbs
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
    ctx.strokeRect(roadX, 0, roadW, H);
    // Center line
    ctx.setLineDash([12, 8]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W/2, 0); ctx.lineTo(W/2, H); ctx.stroke();
    ctx.setLineDash([]);
    // Lane markings
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.globalAlpha = 0.4;
    for (let y = 20; y < H; y += 30) {
        ctx.beginPath(); ctx.moveTo(roadX + roadW * 0.25, y); ctx.lineTo(roadX + roadW * 0.25, y + 15); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(roadX + roadW * 0.75, y); ctx.lineTo(roadX + roadW * 0.75, y + 15); ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

function drawIntersectionRoad(ctx, W, H) {
    ctx.fillStyle = '#cbd5e1';
    // Horizontal road
    ctx.fillRect(0, H/2 - 50, W, 100);
    // Vertical road
    ctx.fillRect(W/2 - 50, 0, 100, H);
    // Outlines
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
    ctx.strokeRect(0, H/2 - 50, W, 100);
    ctx.strokeRect(W/2 - 50, 0, 100, H);
    // Center lines
    ctx.setLineDash([10, 6]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, H/2); ctx.lineTo(W, H/2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W/2, 0); ctx.lineTo(W/2, H); ctx.stroke();
    ctx.setLineDash([]);
}

function drawRoundaboutRoad(ctx, W, H) {
    const cx = W/2, cy = H/2, r = 65, rIn = 30;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath(); ctx.arc(cx, cy, rIn, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, rIn, 0, Math.PI*2); ctx.stroke();
    ctx.setLineDash([6,4]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, (r+rIn)/2, 0, Math.PI*2); ctx.stroke();
    ctx.setLineDash([]);
    // Entry roads
    ctx.fillStyle = '#cbd5e1';
    [0, Math.PI/2, Math.PI, Math.PI*1.5].forEach(a => {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
        ctx.fillRect(r - 2, -16, 35, 32);
        ctx.restore();
    });
}

function drawCar(ctx, x, y, angle, color, label) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    // Shadow
    ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    // Body
    ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-14, -24, 28, 48, 5);
    ctx.fill(); ctx.stroke();
    ctx.shadowColor = 'transparent';
    // Windshields
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.roundRect(-10, -22, 20, 14, 2); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-10,  8,  20, 12, 2); ctx.fill();
    // Wheels
    ctx.fillStyle = '#0f172a';
    [[-13,-14],[+9,-14],[-13,10],[+9,10]].forEach(([wx,wy]) => {
        ctx.beginPath(); ctx.roundRect(wx, wy, 5, 8, 1); ctx.fill();
    });
    // Label
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
}

function drawArrow(ctx, x, y, dir, color) {
    ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.globalAlpha = 0.7;
    const size = 10;
    ctx.beginPath();
    switch (dir) {
        case 'up':    ctx.moveTo(x, y-size); ctx.lineTo(x-6, y+4); ctx.lineTo(x+6, y+4); break;
        case 'down':  ctx.moveTo(x, y+size); ctx.lineTo(x-6, y-4); ctx.lineTo(x+6, y-4); break;
        case 'left':  ctx.moveTo(x-size, y); ctx.lineTo(x+4, y-6); ctx.lineTo(x+4, y+6); break;
        case 'right': ctx.moveTo(x+size, y); ctx.lineTo(x-4, y-6); ctx.lineTo(x-4, y+6); break;
    }
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
}

function drawCollision(ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
    ctx.globalAlpha = 0.9;
    const s = 9;
    ctx.beginPath(); ctx.moveTo(x-s, y-s); ctx.lineTo(x+s, y+s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+s, y-s); ctx.lineTo(x-s, y+s); ctx.stroke();
    // Starburst
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a)*s, y + Math.sin(a)*s);
        ctx.lineTo(x + Math.cos(a)*18, y + Math.sin(a)*18); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}

// ══════════════════════════════════════════════
//  Signalisation on croquis
// ══════════════════════════════════════════════

function drawSignalisation(ctx, W, H, description, scenario) {
    const desc = (description || '').toLowerCase();

    // Detect signs from description text
    const signs = [];
    if (desc.includes('feu rouge') || desc.includes('feu tricolore') || desc.includes('feu ')) signs.push('feu');
    if (desc.includes('stop'))           signs.push('stop');
    if (desc.includes('cédez') || desc.includes('cedez') || desc.includes('priorité à droite')) signs.push('cedez');
    if (desc.includes('passage piéton') || desc.includes('passage pieton') || desc.includes('piéton')) signs.push('pieton');
    if (desc.includes('sens interdit'))  signs.push('interdit');
    if (desc.includes('limitation') || desc.match(/\d{2,3}\s*km/)) signs.push('vitesse');

    if (signs.length === 0 && scenario === 'intersection') signs.push('feu'); // default for intersections

    signs.forEach((sign, i) => {
        let x, y;
        if (scenario === 'intersection') {
            x = i % 2 === 0 ? W/2 + 62 : W/2 - 62;
            y = i % 2 === 0 ? H/2 - 62 : H/2 + 62;
        } else if (scenario === 'roundabout') {
            x = i % 2 === 0 ? W/2 + 90 : W/2 - 90;
            y = H/2 - 30 + i * 25;
        } else {
            x = i % 2 === 0 ? W * 0.12 : W * 0.88;
            y = 30 + i * 45;
        }

        switch (sign) {
            case 'stop':    drawStopSign(ctx, x, y); break;
            case 'feu':     drawTrafficLight(ctx, x, y); break;
            case 'cedez':   drawYieldSign(ctx, x, y); break;
            case 'pieton':  drawCrosswalk(ctx, x, y); break;
            case 'interdit':drawNoEntrySign(ctx, x, y); break;
            case 'vitesse': drawSpeedSign(ctx, x, y, description); break;
        }
    });
}

function drawStopSign(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    const r = 12;
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI / 4) - Math.PI / 8;
        const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 7px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('STOP', x, y);
    ctx.restore();
}

function drawTrafficLight(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = '#333'; ctx.fillRect(x - 2, y + 14, 4, 12);
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath(); ctx.roundRect(x - 7, y - 16, 14, 32, 3); ctx.fill();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.stroke();
    ['#dc2626', '#f59e0b', '#22c55e'].forEach((c, i) => {
        ctx.fillStyle = c; ctx.globalAlpha = i === 0 ? 1 : 0.3;
        ctx.beginPath(); ctx.arc(x, y - 10 + i * 10, 4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.restore();
}

function drawYieldSign(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 12); ctx.lineTo(x + 12, y + 8); ctx.lineTo(x - 12, y + 8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
}

function drawNoEntrySign(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 7, y - 2, 14, 4);
    ctx.restore();
}

function drawCrosswalk(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.7;
    for (let i = -2; i <= 2; i++) ctx.fillRect(x - 8, y + i * 5 - 1, 16, 3);
    ctx.globalAlpha = 1;
    ctx.restore();
}

function drawSpeedSign(ctx, x, y, desc) {
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
    const num = desc.match(/(\d{2,3})\s*km/);
    ctx.fillStyle = '#111'; ctx.font = 'bold 8px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(num ? num[1] : '50', x, y);
    ctx.restore();
}

// ══════════════════════════════════════════════
//  Signature pads
// ══════════════════════════════════════════════

function initSignaturePad(canvasId) {
    const canvas = document.getElementById(canvasId);
    const ctx    = canvas.getContext('2d');
    canvas.width  = canvas.offsetWidth  || 400;
    canvas.height = canvas.offsetHeight || 80;
    ctx.strokeStyle = '#1a3a6b'; ctx.lineWidth = 2; ctx.lineCap = 'round';

    let drawing = false;
    const pos = e => {
        const r = canvas.getBoundingClientRect(), src = e.touches ? e.touches[0] : e;
        return { x: (src.clientX - r.left) * (canvas.width / r.width),
                 y: (src.clientY - r.top)  * (canvas.height / r.height) };
    };
    canvas.addEventListener('mousedown',  e => { drawing = true; ctx.beginPath(); const p = pos(e); ctx.moveTo(p.x, p.y); });
    canvas.addEventListener('mousemove',  e => { if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    canvas.addEventListener('mouseup',    () => drawing = false);
    canvas.addEventListener('mouseleave', () => drawing = false);
    canvas.addEventListener('touchstart', e => { e.preventDefault(); drawing = true; ctx.beginPath(); const p = pos(e); ctx.moveTo(p.x, p.y); }, { passive: false });
    canvas.addEventListener('touchmove',  e => { e.preventDefault(); if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }, { passive: false });
    canvas.addEventListener('touchend',   () => drawing = false);
}

function clearSignature(driver) {
    const c = document.getElementById(`sigCanvas${driver}`);
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
}

window.addEventListener('load', () => {
    initSignaturePad('sigCanvasA');
    initSignaturePad('sigCanvasB');
    initCroquis();
});

// ── Toast ──
function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    t.textContent = msg; t.className = `toast ${type} show`;
    setTimeout(() => t.classList.remove('show'), 3500);
}
