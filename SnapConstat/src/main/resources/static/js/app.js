/* ============================================================
   SnapConstat — Frontend Logic
   ============================================================ */

// ---- DOM References ----
const imageInput      = document.getElementById('imageInput');
const uploadArea      = document.getElementById('uploadArea');
const uploadPlaceholder = document.getElementById('uploadPlaceholder');
const uploadPreviewWrap = document.getElementById('uploadPreviewWrap');
const imagePreview    = document.getElementById('imagePreview');
const removeImageBtn  = document.getElementById('removeImage');
const descInput       = document.getElementById('description');
const charCount       = document.getElementById('charCount');
const form            = document.getElementById('accidentForm');
const submitBtn       = document.getElementById('submitBtn');
const btnText         = document.getElementById('btnText');
const btnLoading      = document.getElementById('btnLoading');
const emptyState      = document.getElementById('emptyState');
const errorState      = document.getElementById('errorState');
const errorMessage    = document.getElementById('errorMessage');
const reportContainer = document.getElementById('reportContainer');

let currentLocation = null;

// ---- Upload Zone ----
uploadArea.addEventListener('click', (e) => {
    if (!e.target.closest('.preview-remove')) imageInput.click();
});
uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.classList.add('over'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('over'));
uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('over');
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith('image/')) setImage(file);
});
imageInput.addEventListener('change', () => { if (imageInput.files[0]) setImage(imageInput.files[0]); });
removeImageBtn.addEventListener('click', () => {
    imageInput.value = '';
    uploadPreviewWrap.hidden = true;
    uploadPlaceholder.style.display = '';
});

function setImage(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        imagePreview.src = e.target.result;
        uploadPlaceholder.style.display = 'none';
        uploadPreviewWrap.hidden = false;
    };
    reader.readAsDataURL(file);
    const dt = new DataTransfer();
    dt.items.add(file);
    imageInput.files = dt.files;
}

// ---- Character Counter ----
descInput.addEventListener('input', () => { charCount.textContent = descInput.value.length; });

// ---- Geolocation ----
document.getElementById('locateBtn').addEventListener('click', async () => {
    const btn  = document.getElementById('locateBtn');
    const hint = document.getElementById('locationHint');
    const inp  = document.getElementById('locationDisplay');

    btn.disabled = true;
    btn.textContent = '⏳ Localisation...';
    hint.textContent = '';

    try {
        const pos = await new Promise((res, rej) =>
            navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000 })
        );
        const { latitude: lat, longitude: lon } = pos.coords;
        const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
            { headers: { 'Accept-Language': 'fr' } }
        );
        const geo = await resp.json();
        const address = geo.display_name || `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
        currentLocation = { lat, lon, address };
        inp.value = address;
        hint.textContent = `✓ GPS : ${lat.toFixed(5)}, ${lon.toFixed(5)}`;
        hint.style.color = '#059669';
        btn.textContent = '✓ Localisé';
        btn.style.cssText = 'background:#ecfdf5;border-color:#059669;color:#059669';
    } catch {
        hint.textContent = 'Impossible de vous localiser. Vérifiez les permissions du navigateur.';
        hint.style.color = '#dc2626';
        btn.disabled = false;
        btn.textContent = '📍 Localiser';
    }
});

// ---- Form Submit ----
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!imageInput.files[0]) { showError('Veuillez sélectionner une photo de la scène d\'accident.'); return; }
    if (!descInput.value.trim()) { showError('Veuillez décrire ce qui s\'est passé.'); return; }

    setLoading(true);
    hideAll();

    const formData = new FormData();
    formData.append('image', imageInput.files[0]);
    formData.append('description', descInput.value.trim());

    try {
        const resp = await fetch('/api/accident/analyze', { method: 'POST', body: formData });
        if (!resp.ok) {
            const err = await resp.json().catch(() => ({}));
            throw new Error(err.error || `Erreur serveur : ${resp.status}`);
        }
        renderReport(await resp.json());
    } catch (err) {
        showError(err.message || 'L\'analyse a échoué. Veuillez réessayer.');
    } finally {
        setLoading(false);
    }
});

// ---- Render Report ----
function renderReport(r) {
    // Top bar
    const badge = document.getElementById('severityBadge');
    badge.textContent = r.severity || 'Inconnu';
    badge.className   = 'severity-pill ' + severityClass(r.severity);

    const now = new Date();
    document.getElementById('reportMeta').textContent =
        `Généré le ${now.toLocaleDateString('fr-FR')} à ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;

    // Location
    if (currentLocation) {
        setText('rLocation', currentLocation.address);
        const link = document.getElementById('rMapLink');
        link.href = `https://www.openstreetmap.org/?mlat=${currentLocation.lat}&mlon=${currentLocation.lon}&zoom=17`;
        document.getElementById('locationSection').hidden = false;
    }

    // Summary
    setText('rDescription', r.description || 'Aucune description disponible.');

    // Infos
    setText('rType',    r.typeAccident      || 'Inconnu');
    setText('rWeather', r.weatherConditions  || 'Inconnue');
    setText('rRoad',    r.roadConditions     || 'Inconnue');

    // Vehicle A
    const vA = r.vehicleA || {};
    const cA = parseVehicleColor(vA.color);
    document.getElementById('vADot').style.background = cA;
    document.getElementById('vAColorSwatch').style.background = cA;
    setText('vAType',     vA.type     || 'Inconnu');
    setText('vAColor',    vA.color    || '—');
    setText('vAPosition', vA.position || '—');
    setText('vADamage',   vA.damage   || 'Aucun dégât constaté');

    // Vehicle B
    const vB = r.vehicleB || {};
    const cB = parseVehicleColor(vB.color);
    document.getElementById('vBDot').style.background = cB;
    document.getElementById('vBColorSwatch').style.background = cB;
    setText('vBType',     vB.type     || 'Inconnu');
    setText('vBColor',    vB.color    || '—');
    setText('vBPosition', vB.position || '—');
    setText('vBDamage',   vB.damage   || 'Aucun dégât constaté');

    // Diagrams
    renderVisualDiagram(r);
    setText('rDiagram', r.diagram || 'Schéma non disponible.');

    // Actions
    const list = document.getElementById('rActions');
    list.innerHTML = '';
    (r.recommendedActions || []).forEach(a => {
        const li = document.createElement('li');
        li.textContent = a;
        list.appendChild(li);
    });

    // Show
    reportContainer.hidden = false;
    reportContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---- Visual SVG Diagram ----
function renderVisualDiagram(report) {
    const el   = document.getElementById('visualDiagram');
    const type = (report.typeAccident || '').toLowerCase();
    const cA   = parseVehicleColor(report.vehicleA?.color);
    const cB   = parseVehicleColor(report.vehicleB?.color);
    const nA   = `${report.vehicleA?.color || ''} ${report.vehicleA?.type || 'A'}`.trim();
    const nB   = `${report.vehicleB?.color || ''} ${report.vehicleB?.type || 'B'}`.trim();

    if      (type.includes('arrière') || type.includes('arriere') || type.includes('rear'))
        el.innerHTML = svgRearEnd(cA, cB, nA, nB);
    else if (type.includes('latéral') || type.includes('lateral') || type.includes('côté')
          || type.includes('side')   || type.includes('intersection'))
        el.innerHTML = svgSideImpact(cA, cB, nA, nB);
    else if (type.includes('frontal') || type.includes('head-on') || type.includes('face'))
        el.innerHTML = svgHeadOn(cA, cB, nA, nB);
    else
        el.innerHTML = svgRearEnd(cA, cB, nA, nB);
}

function parseVehicleColor(s) {
    if (!s) return '#888';
    const c = s.toLowerCase();
    const m = {
        'blanc':'#f0f0f0','white':'#f0f0f0',
        'noir':'#2a2a2a','black':'#2a2a2a',
        'rouge':'#e74c3c','red':'#e74c3c',
        'bleu foncé':'#1a5276','dark blue':'#1a5276',
        'bleu':'#3498db','blue':'#3498db',
        'vert':'#27ae60','green':'#27ae60','olive':'#6d7c2e',
        'gris':'#95a5a6','grey':'#95a5a6','gray':'#95a5a6',
        'argent':'#c0c0c0','silver':'#c0c0c0',
        'jaune':'#f1c40f','yellow':'#f1c40f',
        'orange':'#e67e22','violet':'#9b59b6','purple':'#9b59b6',
        'marron':'#795548','brown':'#795548','beige':'#d4b896',
    };
    for (const [k, v] of Object.entries(m)) { if (c.includes(k)) return v; }
    return '#888';
}

const imp = (x, y) => `
  <circle cx="${x}" cy="${y}" r="20" fill="#e74c3c" opacity=".18"/>
  <circle cx="${x}" cy="${y}" r="12" fill="#e74c3c" opacity=".9"/>
  <text x="${x}" y="${y+5}" text-anchor="middle" fill="white" font-size="13" font-family="Arial" font-weight="bold">✕</text>`;

const roadV = (x, h, w=76) => `<rect x="${x-w/2}" y="0" width="${w}" height="${h}" fill="#3a3a3a"/>
  ${[10,60,115,175,230,285].filter(y=>y<h-20).map(y=>`<rect x="${x-3}" y="${y}" width="6" height="28" fill="#ffd700" opacity=".55" rx="2"/>`).join('')}`;

function svgBase(content, legend='') {
    return `<svg viewBox="0 0 440 320" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-height:320px">
      <rect width="440" height="320" fill="#0f0f1a" rx="12"/>
      ${content}
      <circle cx="22" cy="305" r="7" fill="#e74c3c"/>
      <text x="34" y="310" fill="#bbb" font-size="11" font-family="Arial">Point d'impact</text>
      ${legend}
    </svg>`;
}

function car(x, y, w, h, color, label, windH=22, windW=36) {
    const luma = parseInt(color.replace('#',''), 16);
    const tc = (luma > 0xaaaaaa) ? '#111' : '#fff';
    return `
      <rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" fill="${color}" rx="9"
            stroke="rgba(255,255,255,.15)" stroke-width="1.5"/>
      <rect x="${x-windW/2}" y="${y-h/2+7}" width="${windW}" height="${windH}" fill="rgba(180,225,255,.4)" rx="4"/>
      <text x="${x}" y="${y+6}" text-anchor="middle" fill="${tc}" font-weight="800" font-size="15" font-family="Arial">${label}</text>`;
}

function svgRearEnd(cA, cB, nA, nB) {
    return svgBase(`
      ${roadV(200, 320)}
      <text x="226" y="20" fill="#666" font-size="13" font-family="Arial">↑ circulation</text>
      ${car(200, 100, 54, 88, cA, 'A')}
      <text x="264" y="105" fill="#ccc" font-size="11" font-family="Arial">${nA}</text>
      ${imp(200, 158)}
      ${car(200, 220, 54, 88, cB, 'B')}
      <text x="264" y="225" fill="#ccc" font-size="11" font-family="Arial">${nB}</text>`);
}

function svgSideImpact(cA, cB, nA, nB) {
    return svgBase(`
      ${roadV(200, 320)}
      <rect x="0" y="128" width="440" height="74" fill="#3a3a3a"/>
      <rect x="164" y="128" width="72" height="74" fill="#2e2e2e"/>
      ${[20,280,350].map(x=>`<rect x="${x}" y="161" width="26" height="6" fill="#ffd700" opacity=".55" rx="2"/>`).join('')}
      <text x="226" y="20" fill="#666" font-size="13" font-family="Arial">↑ circulation</text>
      ${car(200, 75, 54, 84, cA, 'A')}
      <text x="200" y="22" text-anchor="middle" fill="#666" font-size="15" font-family="Arial">↑</text>
      <text x="264" y="78" fill="#ccc" font-size="11" font-family="Arial">${nA}</text>
      ${imp(200, 165)}
      ${car(90, 165, 84, 50, cB, 'B', 36, 20)}
      <text x="147" y="165" fill="#666" font-size="16" font-family="Arial">→</text>
      <text x="28" y="128" fill="#ccc" font-size="11" font-family="Arial">${nB}</text>`);
}

function svgHeadOn(cA, cB, nA, nB) {
    return svgBase(`
      ${roadV(200, 320)}
      <text x="226" y="20" fill="#666" font-size="13" font-family="Arial">↓ sens A</text>
      ${car(200, 80, 54, 88, cA, 'A', 22, 36)}
      <rect x="197" y="80-44+8" width="6" height="88" fill="transparent"/>
      <text x="264" y="83" fill="#ccc" font-size="11" font-family="Arial">${nA}</text>
      <text x="200" y="24" text-anchor="middle" fill="#666" font-size="15" font-family="Arial">↓</text>
      ${imp(200, 160)}
      ${car(200, 238, 54, 88, cB, 'B')}
      <text x="264" y="241" fill="#ccc" font-size="11" font-family="Arial">${nB}</text>
      <text x="200" y="302" text-anchor="middle" fill="#666" font-size="15" font-family="Arial">↑ sens B</text>`);
}

// ---- Helpers ----
function severityClass(s) {
    const u = (s || '').toUpperCase();
    if (u.includes('MIN')) return 'sev-minor';
    if (u.includes('GRA') || u.includes('SEV')) return 'sev-severe';
    return 'sev-moderate';
}
function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }
function setLoading(on) { submitBtn.disabled = on; btnText.hidden = on; btnLoading.hidden = !on; }
function hideAll() { emptyState.hidden = true; errorState.hidden = true; reportContainer.hidden = true; }
function showError(msg) {
    hideAll();
    errorMessage.textContent = msg;
    errorState.hidden = false;
}
