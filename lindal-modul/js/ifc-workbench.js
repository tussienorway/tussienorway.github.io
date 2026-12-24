/* Oppkobling av AI IFC-Eksportvask & BIM-Studio (ifc-arkitekt.html) */
(() => {
  'use strict';

  if (typeof IfcEngine === 'undefined') return;

  const $ = (id) => document.getElementById(id);

  let currentIfcText = '';
  let currentFileName = 'Raa_Archicad_Enebolig_UtenMapping.ifc';
  let currentAudit = null;
  let lastBeforeScore = null;
  let lastChangelog = [];

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function downloadBlob(content, fileName, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 80);
  }

  function showStatus(msg) {
    const el = $('exportStatusMsg');
    if (!el) return;
    el.textContent = msg;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => { el.textContent = ''; }, 4000);
  }

  function renderPreviewCanvas(audit, rows) {
    const canvas = $('ifcPreviewCanvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width > 50 ? Math.round(rect.width) : 580;
    const cssH = rect.height > 50 ? Math.round(rect.height) : 300;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = cssW;
    const h = cssH;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#141920';
    ctx.fillRect(0, 0, w, h);

    // Subtle CAD grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 20; y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const hasProxies = (audit?.counts?.proxies || 0) > 0;
    const cx = w / 2;
    const cy = h * 0.66;
    const iso = (x, y, z) => ({
      x: cx + (x - y) * 14,
      y: cy + (x + y) * 7 - z * 16
    });

    const poly = (pts, fill, stroke) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    };

    const slabFill = hasProxies ? 'rgba(220, 38, 38, 0.55)' : 'rgba(148, 163, 184, 0.85)';
    const wallFillL = hasProxies ? 'rgba(239, 68, 68, 0.65)' : 'rgba(197, 155, 109, 0.92)';
    const wallFillR = hasProxies ? 'rgba(185, 28, 28, 0.65)' : 'rgba(158, 118, 76, 0.92)';
    const roofFill = hasProxies ? 'rgba(248, 113, 113, 0.52)' : 'rgba(46, 125, 87, 0.88)';
    const strokeCol = hasProxies ? '#fca5a5' : '#0f172a';

    // Foundation slab
    poly([iso(-6, -5, 0), iso(6, -5, 0), iso(6, 5, 0), iso(-6, 5, 0)], slabFill, strokeCol);
    // Modules (3 modules)
    for (let m = 0; m < 3; m++) {
      const x0 = -6 + m * 4;
      const x1 = x0 + 3.92;
      poly([iso(x0, 5, 0.3), iso(x1, 5, 0.3), iso(x1, 5, 4.6), iso(x0, 5, 4.6)], wallFillL, strokeCol);
      if (m === 2) {
        poly([iso(x1, 5, 0.3), iso(x1, -5, 0.3), iso(x1, -5, 4.6), iso(x1, 5, 4.6)], wallFillR, strokeCol);
      }
      // Window on south wall
      const winCol = hasProxies ? 'rgba(254, 202, 202, 0.7)' : 'rgba(125, 211, 252, 0.85)';
      poly([iso(x0 + 0.9, 5.02, 1.3), iso(x1 - 0.9, 5.02, 1.3), iso(x1 - 0.9, 5.02, 3.4), iso(x0 + 0.9, 5.02, 3.4)], winCol, strokeCol);
    }
    // Pitched roof
    poly([iso(-6.3, 5.3, 4.6), iso(6.3, 5.3, 4.6), iso(6.3, 0, 6.8), iso(-6.3, 0, 6.8)], roofFill, strokeCol);
    poly([iso(6.3, 5.3, 4.6), iso(6.3, 0, 6.8), iso(6.3, -5.3, 4.6)], wallFillR, strokeCol);

    // Status overlay on canvas
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px "Open Sans", sans-serif';
    ctx.fillText(
      hasProxies
        ? `⚠ ADVARSEL: ${audit.counts.proxies} objekter er uklassifiserte IfcBuildingElementProxy`
        : `✓ REN BIM: 0 Proxy-feil · ${rows.length} klassifiserte bygningsdeler (NS 3451)`,
      16, 24
    );
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.fillText(
      `Skjema: ${audit?.schema || 'IFC2X3'} | Etasjer: ${audit?.counts?.storeys || 0} | Maks origo-avstand: ${audit?.counts?.maxCoordDistanceM || 0} m`,
      16, 44
    );
    ctx.restore();
  }

  function renderWorkspace() {
    currentAudit = IfcEngine.auditIFC(currentIfcText);
    const rows = IfcEngine.extractElementsSummary(currentIfcText);

    $('loadedFileBadge').textContent = `Aktiv fil: ${currentFileName}`;
    $('stepSchemaTag').textContent = currentAudit.schema || 'IFC2X3';

    const circle = $('bimScoreCircle');
    circle.textContent = String(currentAudit.score);
    circle.className = 'score-circle ' + (currentAudit.score >= 85 ? 'good' : currentAudit.score >= 55 ? 'mid' : 'bad');

    $('bimGradeLabel').textContent = currentAudit.grade;
    $('bimOriginLabel').textContent = `Opprinnelse: ${currentAudit.originatingSystem || 'Ukjent'}`;

    const deltaBadge = $('bimDeltaBadge');
    if (lastBeforeScore !== null && currentAudit.score > lastBeforeScore) {
      deltaBadge.textContent = `↑ +${currentAudit.score - lastBeforeScore} poeng forbedring etter AI-vask`;
      deltaBadge.classList.remove('hidden');
    } else {
      deltaBadge.classList.add('hidden');
    }

    const c = currentAudit.counts || {};
    const kpis = [
      ['Proxy-klosser', c.proxies ?? 0],
      ['Ekte vegger', c.walls ?? 0],
      ['Dekker / Tak', (c.slabs || 0) + (c.roofs || 0)],
      ['Vinduer / Dører', (c.windows || 0) + (c.doors || 0)],
      ['NS 3451 grupper', c.classifications ?? 0],
      ['Ugyldige GUID', c.invalidGuids ?? 0]
    ];
    $('bimKpiStrip').innerHTML = kpis.map(([lbl, val]) =>
      `<div class="kpi-box"><small>${esc(lbl)}</small><b>${esc(val)}</b></div>`
    ).join('');

    const logWrap = $('changelogWrap');
    if (lastChangelog.length > 0) {
      logWrap.classList.remove('hidden');
      $('changelogList').innerHTML = lastChangelog.map(item => `<li class="log-item">✓ ${esc(item)}</li>`).join('');
    } else {
      logWrap.classList.add('hidden');
      $('changelogList').innerHTML = '';
    }

    const issueItems = [];
    for (const iss of currentAudit.issues || []) {
      const cls = iss.severity === 'critical' || iss.severity === 'high' ? '' : 'medium';
      issueItems.push(`<li class="issue-item ${cls}"><strong>⚠ ${esc(iss.title)}</strong><br>${esc(iss.detail)}</li>`);
    }
    for (const st of currentAudit.strengths || []) {
      issueItems.push(`<li class="issue-item ok"><strong>✓ Godkjent:</strong> ${esc(st)}</li>`);
    }
    $('issueList').innerHTML = issueItems.join('');

    // STEP preview (highlight key lines)
    const allLines = currentIfcText.split(/\r?\n/);
    const interesting = allLines.filter(ln =>
      /^FILE_|^#\d+=(IFCPROJECT|IFCSITE|IFCBUILDINGSTOREY|IFCELEMENTASSEMBLY|IFCWALL|IFCSLAB|IFCROOF|IFCWINDOW|IFCDOOR|IFCBUILDINGELEMENTPROXY|IFCCLASSIFICATIONREFERENCE|IFCPROPERTYSET|IFCELEMENTQUANTITY)\b/.test(ln)
    );
    $('stepCodePreview').textContent = (interesting.length ? interesting : allLines).slice(0, 48).join('\n');

    // Quantity & Classification Table
    $('qtoTableBody').innerHTML = rows.length
      ? rows.map(r => `<tr>
          <td><code>${esc(r.stepId)}</code></td>
          <td><span class="${r.isProxy ? 'proxy-pill' : 'clean-pill'}">${esc(r.ifcClass)}</span></td>
          <td><b>${esc(r.ns3451)}</b></td>
          <td>${esc(r.storey)}</td>
          <td>${esc(r.name)}</td>
          <td>${r.areaM2 > 0 ? r.areaM2.toFixed(1) : '–'}</td>
          <td>${r.volumeM3 > 0 ? r.volumeM3.toFixed(2) : '–'}</td>
        </tr>`).join('')
      : `<tr><td colspan="7">Ingen fysiske bygningsdeler funnet i filen.</td></tr>`;

    renderPreviewCanvas(currentAudit, rows);
  }

  function refreshProjectSyncBar() {
    const sumEl = $('ifcProjectSyncSummary');
    const linkEl = $('linkIfcToStudio');
    if (typeof ProjectStore === 'undefined') return;
    const saved = ProjectStore.hasSaved();
    const activeData = saved.exists && saved.data ? saved.data : null;
    if (sumEl) {
      if (activeData && (saved.userModified || activeData.updatedAt)) {
        const auditInfo = activeData.ifcAudit ? ` · Sist vasket BIM: ${activeData.ifcAudit.score}/100 (${activeData.ifcAudit.schema})` : '';
        sumEl.textContent = `Aktivt prosjekt: ${ProjectStore.formatSummary(activeData)}${auditInfo}`;
      } else {
        sumEl.textContent = 'Ingen aktiv tomt i ProjectStore ennå — kjør AI IFC-vask eller generer fra Studio/Tomteplanlegger.';
      }
    }
    if (linkEl) {
      linkEl.href = activeData ? ProjectStore.encodeShareUrl(activeData, 'studio.html') : 'studio.html';
    }
  }

  function extractModelGeometryFromIfc() {
    const c = currentAudit?.counts || {};
    const floorsFromIfc = Math.max(1, Math.min(3, (c.storeys || 2) > 1 && currentIfcText.includes('Fundament') ? c.storeys - 1 : (c.storeys || 2)));
    const modsPerFloor = c.assemblies > 0 ? Math.max(1, Math.min(12, Math.round(c.assemblies / floorsFromIfc))) : 3;
    const roofType = /SHED_ROOF|pulttak/i.test(currentIfcText) ? 'pult' : (/FLAT_ROOF|flatt/i.test(currentIfcText) ? 'flatt' : 'saltak');
    return { floors: floorsFromIfc, modCount: modsPerFloor, roof: roofType };
  }

  function syncActiveModelToProjectStore(includeBuilding = false) {
    if (typeof ProjectStore === 'undefined' || !currentAudit) return null;
    const auditPayload = {
      score: currentAudit.score,
      schema: currentAudit.schema || 'IFC2X3',
      fileName: currentFileName,
      proxies: currentAudit.counts?.proxies ?? 0,
      walls: currentAudit.counts?.walls ?? 0,
      updatedAt: new Date().toISOString()
    };
    const partial = { ifcAudit: auditPayload };
    if (includeBuilding) {
      const geom = extractModelGeometryFromIfc();
      partial.building = {
        modCount: geom.modCount,
        floors: geom.floors,
        roof: geom.roof
      };
    }
    const saved = ProjectStore.save(partial, { sourcePage: 'ifc', userModified: true });
    refreshProjectSyncBar();
    return saved;
  }

  function loadFromProjectStore(sharedInput) {
    if (typeof ProjectStore === 'undefined') return false;
    const s = sharedInput || ProjectStore.load({ hash: '' });
    if (!s || !s.building) return false;
    const schema = $('selTargetSchema')?.value || 'IFC2X3';
    const b = s.building;
    const projName = s.projectName || s.address?.text || 'Lindal_Prosjekt';
    const roofType = b.roof === 'pult' ? 'pulttak' : (b.roof || 'saltak');
    lastBeforeScore = null;
    lastChangelog = [];
    const gen = IfcEngine.generateModularBuildingIFC({
      schema,
      projectName: projName,
      moduleCount: b.modCount || 3,
      moduleWidth: b.modWidth || 3.9,
      moduleLength: b.modLen || 10.2,
      floors: b.floors || 2,
      roofType,
      cladding: b.cladding || 'Malmfuru',
      deliveryLevel: s.deliveryLevel || undefined,
      lat: s.address?.lat,
      lon: s.address?.lon,
      rooms: Array.isArray(s.rooms) ? s.rooms : undefined
    });
    currentIfcText = gen.ifcContent;
    currentFileName = gen.fileName;
    document.querySelectorAll('.sample-btn').forEach(btn => btn.classList.remove('active'));
    renderWorkspace();
    syncActiveModelToProjectStore(false);
    showStatus(`Genererte 3D IFC fra ProjectStore (${b.modCount} mod × ${b.floors} etg, ${roofType}) — ${currentAudit?.score}/100 ✔`);
    return true;
  }

  function loadSample(kind) {
    lastBeforeScore = null;
    lastChangelog = [];
    if (kind === 'lindal_clean') {
      const schema = $('selTargetSchema')?.value || 'IFC2X3';
      const gen = IfcEngine.generateModularBuildingIFC({
        schema,
        projectName: 'Lindal_Enebolig_3x2',
        moduleCount: 3,
        moduleWidth: 3.9,
        moduleLength: 10.2,
        floors: 2,
        roofType: 'saltak',
        cladding: 'Malmfuru'
      });
      currentIfcText = gen.ifcContent;
      currentFileName = gen.fileName;
    } else {
      currentIfcText = IfcEngine.generateSampleDirtyIFC(kind);
      currentFileName = kind === 'revit' ? 'Raa_Revit_Tilbygg_Usortert.ifc' : 'Raa_Archicad_Enebolig_UtenMapping.ifc';
    }
    renderWorkspace();
  }

  function runAiClean() {
    const targetSchema = $('selTargetSchema')?.value || 'IFC2X3';
    const saved = typeof ProjectStore !== 'undefined' ? ProjectStore.load({ hash: '' }) : null;
    const res = IfcEngine.enhanceIFC(currentIfcText, {
      targetSchema,
      lat: saved?.address?.lat,
      lon: saved?.address?.lon,
      projectName: saved?.projectName || saved?.address?.text || undefined
    });
    if (!res.valid) {
      showStatus('Kunne ikke vaske filen: ' + (res.error || 'Ugyldig STEP-format'));
      return;
    }
    lastBeforeScore = res.beforeAudit.score;
    lastChangelog = res.changelog.length ? res.changelog : ['Bekreftet og re-eksportert til ' + targetSchema + ' uten feil.'];
    currentIfcText = res.ifcContent;
    currentFileName = res.fileName;
    renderWorkspace();
    syncActiveModelToProjectStore(false);
    showStatus(`AI-vask ferdig: BIM-score økte til ${res.afterAudit.score}/100!`);
  }

  function renderCadGuide(cadKey) {
    const g = IfcEngine.getCadExportGuide(cadKey);
    $('cadGuideTitle').textContent = g.title;
    $('cadGuideSummary').textContent = g.summary;
    $('cadGuideSteps').innerHTML = g.steps.map(s => `<li>${esc(s)}</li>`).join('');
  }

  // Event wiring
  document.querySelectorAll('.sample-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sample-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadSample(btn.dataset.sample);
    });
  });

  $('btnRunIfcClean')?.addEventListener('click', runAiClean);

  const fileInput = $('ifcFileInput');
  const handleUploadedText = (text, name) => {
    lastBeforeScore = null;
    lastChangelog = [];
    currentIfcText = text;
    currentFileName = name || 'opplastet_modell.ifc';
    document.querySelectorAll('.sample-btn').forEach(b => b.classList.remove('active'));
    renderWorkspace();
    showStatus(`Leste inn ${currentFileName} (${currentIfcText.length.toLocaleString('nb-NO')} tegn)`);
  };

  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => handleUploadedText(String(reader.result || ''), file.name);
    reader.readAsText(file);
  });

  const dropzone = $('ifcDropzone');
  if (dropzone) {
    ['dragenter', 'dragover'].forEach(ev => dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    }));
    ['dragleave', 'drop'].forEach(ev => dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    }));
    dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => handleUploadedText(String(reader.result || ''), file.name);
      reader.readAsText(file);
    });
  }

  $('btnDownloadCleanedIfc')?.addEventListener('click', () => {
    downloadBlob(currentIfcText, currentFileName, 'application/x-step');
    showStatus(`Lastet ned ${currentFileName} ✔`);
  });

  $('btnDownloadCsv')?.addEventListener('click', () => {
    const rows = IfcEngine.extractElementsSummary(currentIfcText);
    const csv = IfcEngine.exportCSVQuantities(rows);
    const csvName = currentFileName.replace(/\.ifc$/i, '') + '_NS3451_mengder.csv';
    downloadBlob(csv, csvName, 'text/csv;charset=utf-8');
    showStatus(`Lastet ned mengdeliste ${csvName} ✔`);
  });

  $('btnDownloadGltf')?.addEventListener('click', () => {
    const c = currentAudit?.counts || {};
    const floorsFromIfc = Math.max(1, Math.min(4, (c.storeys || 2) > 1 && currentIfcText.includes('Fundament') ? c.storeys - 1 : (c.storeys || 2)));
    const modsPerFloor = c.assemblies > 0 ? Math.max(1, Math.min(12, Math.round(c.assemblies / floorsFromIfc))) : 3;
    const roofType = /SHED_ROOF|pulttak/i.test(currentIfcText) ? 'pulttak' : (/FLAT_ROOF|flatt/i.test(currentIfcText) ? 'flatt' : 'saltak');
    const gltf = IfcEngine.exportGLTF({
      projectName: currentFileName.replace(/\.ifc$/i, ''),
      moduleCount: modsPerFloor,
      moduleWidth: 3.9,
      moduleLength: 10.2,
      floors: floorsFromIfc,
      roofType
    });
    downloadBlob(gltf.gltfJson, gltf.fileName, 'model/gltf+json');
    showStatus(`Lastet ned ${gltf.fileName} (${gltf.triangleCount} trekanter) ✔`);
  });

  $('btnCopyAuditReport')?.addEventListener('click', async () => {
    if (!currentAudit) return;
    const reportText = [
      `LINDAL MODUL — AI IFC KVALITETSRAPPORT`,
      `Fil: ${currentFileName} (${currentAudit.schema || 'IFC2X3'})`,
      `BIM-Kvalitetsscore: ${currentAudit.score}/100 — ${currentAudit.grade}`,
      `Proxy-objekter: ${currentAudit.counts?.proxies ?? 0} | Vegger: ${currentAudit.counts?.walls ?? 0} | NS 3451-grupper: ${currentAudit.counts?.classifications ?? 0}`,
      ...(lastChangelog.length ? ['', 'Utført av AI IFC-vask:', ...lastChangelog.map(x => '- ' + x)] : []),
      ...(currentAudit.issues?.length ? ['', 'Gjenstående merknader:', ...currentAudit.issues.map(i => '- ' + i.title)] : ['', 'Ingen skjemafeil eller Proxy-objekter funnet.'])
    ].join('\n');
    try {
      await navigator.clipboard.writeText(reportText);
      showStatus('BIM-rapport kopiert til utklippstavlen ✔');
    } catch {
      showStatus('Rapport klar (' + currentAudit.score + '/100)');
    }
  });

  document.querySelectorAll('.cad-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.cad-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderCadGuide(tab.dataset.cad);
    });
  });

  $('btnIfcLoadFromStore')?.addEventListener('click', () => {
    loadFromProjectStore();
  });

  $('btnIfcSaveToStore')?.addEventListener('click', () => {
    const saved = syncActiveModelToProjectStore(true);
    if (saved) {
      showStatus(`Synkroniserte BIM-data (${saved.building.modCount} mod × ${saved.building.floors} etg, ${saved.ifcAudit?.score ?? 0}/100) til ProjectStore ✔`);
    }
  });

  if (typeof ProjectStore !== 'undefined' && typeof ProjectStore.subscribe === 'function') {
    ProjectStore.subscribe(() => refreshProjectSyncBar());
  }

  window.LindalIfcWorkbench = {
    loadFromProjectStore: () => loadFromProjectStore(),
    syncToProjectStore: (includeBuilding = true) => syncActiveModelToProjectStore(includeBuilding),
    getAudit: () => currentAudit,
    getIfcText: () => currentIfcText
  };

  // Init default view (beholder Raa Archicad 16/100 med mindre #p= er eksplisitt oppgitt)
  renderCadGuide('archicad');
  const sharedHash = (typeof ProjectStore !== 'undefined' && typeof location !== 'undefined' && location.hash.includes('#p='))
    ? ProjectStore.decodeShareHash(location.hash)
    : null;
  if (sharedHash && sharedHash.building) {
    loadFromProjectStore(sharedHash);
  } else {
    loadSample('archicad');
  }
  refreshProjectSyncBar();
  window.addEventListener('resize', () => {
    if (currentAudit) {
      renderPreviewCanvas(currentAudit, IfcEngine.extractElementsSummary(currentIfcText));
    }
  });
})();
