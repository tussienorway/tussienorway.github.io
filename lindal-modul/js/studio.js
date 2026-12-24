(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. FORHÅNDSDEFINERTE KONSEPTLØSNINGER
     ------------------------------------------------------------------------ */
  const PRESET_CONCEPTS = {
    skogsbrynet: {
      projectName: 'Skogsbrynet — Kompakt',
      deliveryLevel: 'Prefabrikkerte boligmoduler',
      plotArea: 650,
      maxUtilizationPct: 25,
      moduleCount: 2,
      moduleWidth: 3.6,
      moduleLength: 9.6,
      floors: 1,
      roofType: 'pulttak',
      cladding: 'Stående malmfuru',
      userRateLow: 33000,
      userRateHigh: 43000,
      userSiteCost: 650000,
      rooms: [
        { id: 'r1', name: 'Stue / Kjøkken', area: 28, floor: 1 },
        { id: 'r2', name: 'Hovedsoverom', area: 12, floor: 1 },
        { id: 'r3', name: 'Gjesterom / Kontor', area: 8, floor: 1 },
        { id: 'r4', name: 'Bad / Vaskerom', area: 6.5, floor: 1 },
        { id: 'r5', name: 'Entré / Teknisk', area: 5.5, floor: 1 }
      ]
    },
    grenstol: {
      projectName: 'Grenstøl — Familiebolig',
      deliveryLevel: 'Prefabrikkerte boligmoduler',
      plotArea: 800,
      maxUtilizationPct: 25,
      moduleCount: 3,
      moduleWidth: 3.6,
      moduleLength: 10.2,
      floors: 2,
      roofType: 'saltak',
      cladding: 'Grankledning i skoggrønn',
      userRateLow: 32000,
      userRateHigh: 44000,
      userSiteCost: 850000,
      rooms: [
        { id: 'r1', name: 'Allrom / Kjøkken', area: 42, floor: 1 },
        { id: 'r2', name: 'Entré / Garderobe', area: 11, floor: 1 },
        { id: 'r3', name: 'Bad 1. etg / Vask', area: 9, floor: 1 },
        { id: 'r4', name: 'Teknisk / Bod', area: 8, floor: 1 },
        { id: 'r5', name: 'Loftstue / Kontor', area: 24, floor: 2 },
        { id: 'r6', name: 'Hovedsoverom', area: 16, floor: 2 },
        { id: 'r7', name: 'Soverom 2', area: 12, floor: 2 },
        { id: 'r8', name: 'Soverom 3', area: 12, floor: 2 },
        { id: 'r9', name: 'Bad 2. etg', area: 8, floor: 2 }
      ]
    },
    kystlinjen: {
      projectName: 'Kystlinjen — Generasjon',
      deliveryLevel: 'Kombinert arkitektur og modul',
      plotArea: 1100,
      maxUtilizationPct: 22,
      moduleCount: 4,
      moduleWidth: 3.8,
      moduleLength: 10.8,
      floors: 2,
      roofType: 'flatt',
      cladding: 'Brent treverk',
      userRateLow: 35000,
      userRateHigh: 48000,
      userSiteCost: 1150000,
      rooms: [
        { id: 'r1', name: 'Stue / Spisesone', area: 48, floor: 1 },
        { id: 'r2', name: 'Kjøkken & Spiskammer', area: 22, floor: 1 },
        { id: 'r3', name: 'Praktikantdel / Studio', area: 28, floor: 1 },
        { id: 'r4', name: 'Entré / Vaskerom / Teknisk', area: 18, floor: 1 },
        { id: 'r5', name: 'Foreldresuite m/ bad', area: 28, floor: 2 },
        { id: 'r6', name: 'Galleri / Bibliotek', area: 26, floor: 2 },
        { id: 'r7', name: 'Soverom 2', area: 14, floor: 2 },
        { id: 'r8', name: 'Soverom 3', area: 14, floor: 2 },
        { id: 'r9', name: 'Soverom 4', area: 12, floor: 2 },
        { id: 'r10', name: 'Fellesbad 2. etg', area: 9, floor: 2 }
      ]
    }
  };

  const ALLOWED_ROOFS = ['saltak', 'pulttak', 'flatt'];
  const ALLOWED_CLADDINGS = [
    'Stående malmfuru',
    'Grankledning i skoggrønn',
    'Brent treverk',
    'Ubehandlet kjerneved'
  ];
  const ALLOWED_DELIVERIES = [
    'Prefabrikkerte boligmoduler',
    'Prefabrikkerte bygningselementer',
    'Precut konstruksjonspakke',
    'Kombinert arkitektur og modul'
  ];

  const STORAGE_KEY = 'lindal_studio_saved_projects_v1';

  /* Applikasjonens aktive tilstand */
  const state = JSON.parse(JSON.stringify(PRESET_CONCEPTS.grenstol));
  state.rotationDeg = 42;
  state.explodePct = 0;
  state.aiConnected = false;
  state.addressMeta = null;

  let studioUserTouched = false;
  let applyingProjectStore = false;

  function refreshProjectStoreBar() {
    const sumEl = document.getElementById('studioProjectSyncSummary');
    const linkEl = document.getElementById('linkStudioToPlanner');
    if (typeof ProjectStore === 'undefined') return;
    const saved = ProjectStore.hasSaved();
    const activeData = saved.exists && saved.data ? saved.data : null;
    if (sumEl) {
      if (activeData && (saved.userModified || activeData.updatedAt)) {
        sumEl.textContent = 'Aktivt prosjekt: ' + ProjectStore.formatSummary(activeData) +
          (activeData.sourcePage ? ' (fra ' + activeData.sourcePage + ')' : '');
      } else {
        sumEl.textContent = 'Ingen aktiv tomt i ProjectStore ennå — endringer lagres automatisk når du redigerer.';
      }
    }
    if (linkEl) {
      linkEl.href = activeData ? ProjectStore.encodeShareUrl(activeData, 'index.html') : 'index.html';
    }
  }

  function applyFromProjectStore(shared) {
    if (!shared || !shared.building) return false;
    applyingProjectStore = true;
    try {
      if (shared.projectName) {
        state.projectName = shared.projectName;
      } else if (shared.address && shared.address.text) {
        state.projectName = shared.address.text + (shared.address.gnrBnr ? ' (' + shared.address.gnrBnr + ')' : '');
      }
      if (shared.address) state.addressMeta = JSON.parse(JSON.stringify(shared.address));
      if (shared.deliveryLevel && ALLOWED_DELIVERIES.includes(shared.deliveryLevel)) {
        state.deliveryLevel = shared.deliveryLevel;
      } else if (shared.building.level && typeof ProjectStore !== 'undefined' && ProjectStore.LEVEL_TO_DELIVERY[shared.building.level]) {
        state.deliveryLevel = ProjectStore.LEVEL_TO_DELIVERY[shared.building.level];
      }
      state.plotArea = clamp(round1(toSafeNum(shared.plotAreaSqm, state.plotArea)), 50, 50000);
      state.maxUtilizationPct = clamp(round1(toSafeNum(shared.maxByaPct, state.maxUtilizationPct)), 5, 100);
      state.moduleCount = clamp(Math.round(toSafeNum(shared.building.modCount, state.moduleCount)), 1, 8);
      state.moduleWidth = clamp(round1(toSafeNum(shared.building.modWidth, state.moduleWidth)), 3.0, 4.5);
      state.moduleLength = clamp(round1(toSafeNum(shared.building.modLen, state.moduleLength)), 6.0, 12.6);
      state.floors = clamp(Math.round(toSafeNum(shared.building.floors, state.floors)), 1, 2);
      state.roofType = shared.building.roof === 'pult' ? 'pulttak' : (ALLOWED_ROOFS.includes(shared.building.roof) ? shared.building.roof : state.roofType);
      if (shared.building.cladding && typeof ProjectStore !== 'undefined') {
        state.cladding = ProjectStore.normalizeCladdingStudio(shared.building.cladding);
      }
      if (Number.isFinite(Number(shared.userRateLow))) state.userRateLow = Math.max(0, Math.round(Number(shared.userRateLow)));
      if (Number.isFinite(Number(shared.userRateHigh))) state.userRateHigh = Math.max(state.userRateLow, Math.round(Number(shared.userRateHigh)));
      if (Number.isFinite(Number(shared.userSiteCost))) state.userSiteCost = Math.max(0, Math.round(Number(shared.userSiteCost)));
      if (Array.isArray(shared.rooms) && shared.rooms.length > 0) {
        state.rooms = shared.rooms.map((r, i) => ({
          id: r.id || ('rm_' + i),
          name: String(r.name || ('Rom ' + (i + 1))).slice(0, 40),
          area: clamp(round1(toSafeNum(r.area, 12)), 1, 300),
          floor: state.floors === 2 && Number(r.floor) === 2 ? 2 : 1,
          windowAreaM2: Number.isFinite(Number(r.windowAreaM2)) ? clamp(round1(Number(r.windowAreaM2)), 0, 40) : undefined
        }));
      }
      return true;
    } finally {
      applyingProjectStore = false;
    }
  }

  function pushToProjectStore(opts = {}) {
    if (applyingProjectStore || typeof ProjectStore === 'undefined') return null;
    const level = ProjectStore.DELIVERY_TO_LEVEL[state.deliveryLevel] || 'modul';
    const roof = state.roofType === 'pulttak' ? 'pult' : state.roofType;
    const saved = ProjectStore.save({
      projectName: state.projectName,
      deliveryLevel: state.deliveryLevel,
      ...(state.addressMeta ? { address: state.addressMeta } : {}),
      plotAreaSqm: state.plotArea,
      maxByaPct: state.maxUtilizationPct,
      building: {
        modCount: state.moduleCount,
        modLen: state.moduleLength,
        modWidth: state.moduleWidth,
        floors: state.floors,
        roof,
        level,
        cladding: state.cladding
      },
      rooms: state.rooms.map(r => ({
        id: r.id,
        name: r.name,
        area: r.area,
        floor: r.floor,
        windowAreaM2: Number.isFinite(Number(r.windowAreaM2)) ? r.windowAreaM2 : 2.0
      })),
      userRateLow: state.userRateLow,
      userRateHigh: state.userRateHigh,
      userSiteCost: state.userSiteCost
    }, { sourcePage: 'studio', userModified: true, silent: Boolean(opts.silent) });
    refreshProjectStoreBar();
    return saved;
  }

  /* ------------------------------------------------------------------------
     2. HJELPEFUNKSJONER FOR TALLSIKKERHET OG FORMAT
     ------------------------------------------------------------------------ */
  function toSafeNum(val, fallback) {
    const n = typeof val === 'number' ? val : Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function formatNoNum(n, decimals = 1) {
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString('nb-NO', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatCurrency(n) {
    if (!Number.isFinite(n)) return '0 kr';
    return Math.round(n).toLocaleString('nb-NO') + ' kr';
  }

  /* ------------------------------------------------------------------------
     3. KJERNEFUNKSJONER: VALIDATEPROJECT & CALCULATE (EKSPONERES PÅ WINDOW)
     ------------------------------------------------------------------------ */
  function validateProject(candidate) {
    const errors = [];
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return { valid: false, errors: ['Prosjektdata må være et gyldig JSON-objekt.'], sanitized: null };
    }

    const projectName = typeof candidate.projectName === 'string' ? candidate.projectName.trim() : '';
    if (!projectName || projectName.length > 100) {
      errors.push('Prosjektnavn må være en tekst mellom 1 og 100 tegn.');
    }

    const plotArea = Number(candidate.plotArea);
    if (!Number.isFinite(plotArea) || plotArea <= 0 || plotArea > 100000) {
      errors.push('Tomteareal må være et positivt tall mellom 1 og 100 000 m².');
    }

    const maxUtilizationPct = Number(candidate.maxUtilizationPct);
    if (!Number.isFinite(maxUtilizationPct) || maxUtilizationPct <= 0 || maxUtilizationPct > 100) {
      errors.push('Maksimal utnyttelsesgrad må være mellom 1 % og 100 %.');
    }

    const moduleCount = Number(candidate.moduleCount);
    if (!Number.isInteger(moduleCount) || moduleCount < 1 || moduleCount > 12) {
      errors.push('Antall moduler per etasje må være et heltall mellom 1 og 12.');
    }

    const moduleWidth = Number(candidate.moduleWidth);
    if (!Number.isFinite(moduleWidth) || moduleWidth < 2.4 || moduleWidth > 5.0) {
      errors.push('Modulbredde må være mellom 2.4 m og 5.0 m.');
    }

    const moduleLength = Number(candidate.moduleLength);
    if (!Number.isFinite(moduleLength) || moduleLength < 4.0 || moduleLength > 16.0) {
      errors.push('Modullengde må være mellom 4.0 m og 16.0 m.');
    }

    const floors = Number(candidate.floors);
    if (!Number.isInteger(floors) || (floors !== 1 && floors !== 2)) {
      errors.push('Antall etasjer må være 1 eller 2.');
    }

    const roofType = candidate.roofType;
    if (!ALLOWED_ROOFS.includes(roofType)) {
      errors.push('Ugyldig takform valgt.');
    }

    const cladding = candidate.cladding || 'Grankledning i skoggrønn';
    const deliveryLevel = candidate.deliveryLevel || 'Prefabrikkerte boligmoduler';

    const userRateLow = candidate.userRateLow !== undefined ? Number(candidate.userRateLow) : 0;
    const userRateHigh = candidate.userRateHigh !== undefined ? Number(candidate.userRateHigh) : 0;
    const userSiteCost = candidate.userSiteCost !== undefined ? Number(candidate.userSiteCost) : 0;

    if (!Number.isFinite(userRateLow) || userRateLow < 0 || !Number.isFinite(userRateHigh) || userRateHigh < 0) {
      errors.push('Kvadratmetersatser kan ikke være negative eller ugyldige tall.');
    }
    if (Number.isFinite(userRateLow) && Number.isFinite(userRateHigh) && userRateHigh < userRateLow) {
      errors.push('Høy kvadratmetersats kan ikke være lavere enn lav sats.');
    }
    if (!Number.isFinite(userSiteCost) || userSiteCost < 0) {
      errors.push('Fastpost for tomt/grunnarbeid kan ikke være negativ.');
    }

    if (!Array.isArray(candidate.rooms) || candidate.rooms.length === 0) {
      errors.push('Romprogrammet må inneholde minst ett rom.');
    } else {
      candidate.rooms.forEach((rm, idx) => {
        if (!rm || typeof rm !== 'object') {
          errors.push('Rom nr. ' + (idx + 1) + ' mangler gyldig struktur.');
          return;
        }
        const rName = typeof rm.name === 'string' ? rm.name.trim() : '';
        const rArea = Number(rm.area);
        const rFloor = Number(rm.floor || 1);
        if (!rName) {
          errors.push('Rom nr. ' + (idx + 1) + ' mangler navn.');
        }
        if (!Number.isFinite(rArea) || rArea <= 0 || rArea > 500) {
          errors.push('Rom "' + (rName || idx + 1) + '" har ugyldig areal.');
        }
        if (rFloor !== 1 && rFloor !== 2) {
          errors.push('Rom "' + (rName || idx + 1) + '" har ugyldig etasje.');
        }
      });
    }

    if (errors.length > 0) {
      return { valid: false, errors, sanitized: null };
    }

    const sanitized = {
      projectName: projectName.slice(0, 80),
      deliveryLevel: ALLOWED_DELIVERIES.includes(deliveryLevel) ? deliveryLevel : ALLOWED_DELIVERIES[0],
      plotArea: round1(plotArea),
      maxUtilizationPct: round1(maxUtilizationPct),
      moduleCount: moduleCount,
      moduleWidth: round1(moduleWidth),
      moduleLength: round1(moduleLength),
      floors: floors,
      roofType: roofType,
      cladding: ALLOWED_CLADDINGS.includes(cladding) ? cladding : ALLOWED_CLADDINGS[0],
      userRateLow: Math.round(userRateLow),
      userRateHigh: Math.round(userRateHigh),
      userSiteCost: Math.round(userSiteCost),
      rooms: candidate.rooms.map((r, i) => ({
        id: typeof r.id === 'string' && r.id ? r.id : 'rm_' + i + '_' + Date.now(),
        name: String(r.name).trim().slice(0, 40),
        area: round1(Number(r.area)),
        floor: Number(r.floor) === 2 && floors === 2 ? 2 : 1
      }))
    };

    return { valid: true, errors: [], sanitized };
  }

  function calculate(inputState) {
    const s = inputState || state;

    const moduleCount = clamp(Math.round(toSafeNum(s.moduleCount, 1)), 1, 12);
    const moduleWidth = clamp(toSafeNum(s.moduleWidth, 3.6), 2.4, 5.0);
    const moduleLength = clamp(toSafeNum(s.moduleLength, 10.2), 4.0, 16.0);
    const floors = toSafeNum(s.floors, 1) === 2 ? 2 : 1;
    const plotArea = clamp(toSafeNum(s.plotArea, 800), 1, 100000);
    const maxUtilizationPct = clamp(toSafeNum(s.maxUtilizationPct, 25), 1, 100);

    const singleModuleArea = round1(moduleWidth * moduleLength);
    const footprintArea = round1(moduleCount * moduleWidth * moduleLength);
    const grossModuleArea = round1(footprintArea * floors);
    const totalModules = moduleCount * floors;

    /* Veiledende indre netto ramme (~84 % av utvendig modulvolum pga yttervegger/modulskjøter) */
    const estimatedUsableArea = round1(grossModuleArea * 0.84);

    const maxAllowedFootprint = round1(plotArea * (maxUtilizationPct / 100));
    const utilizationPct = round1((footprintArea / plotArea) * 100);
    const utilizationExceeded = footprintArea > maxAllowedFootprint;

    const rooms = Array.isArray(s.rooms) ? s.rooms : [];
    let roomProgramArea = 0;
    let floor1RoomArea = 0;
    let floor2RoomArea = 0;

    for (let i = 0; i < rooms.length; i++) {
      const a = toSafeNum(rooms[i].area, 0);
      if (a > 0) {
        roomProgramArea += a;
        if (Number(rooms[i].floor) === 2 && floors === 2) {
          floor2RoomArea += a;
        } else {
          floor1RoomArea += a;
        }
      }
    }

    roomProgramArea = round1(roomProgramArea);
    floor1RoomArea = round1(floor1RoomArea);
    floor2RoomArea = round1(floor2RoomArea);

    const roomCapacityExceeded = roomProgramArea > estimatedUsableArea;

    const rateLow = Math.max(0, toSafeNum(s.userRateLow, 0));
    const rateHigh = Math.max(rateLow, toSafeNum(s.userRateHigh, 0));
    const siteCost = Math.max(0, toSafeNum(s.userSiteCost, 0));

    const budgetLow = Math.round(grossModuleArea * rateLow + siteCost);
    const budgetHigh = Math.round(grossModuleArea * rateHigh + siteCost);

    return {
      singleModuleArea,
      footprintArea,
      grossModuleArea,
      totalModules,
      estimatedUsableArea,
      plotArea,
      maxUtilizationPct,
      maxAllowedFootprint,
      utilizationPct,
      utilizationExceeded,
      roomProgramArea,
      floor1RoomArea,
      floor2RoomArea,
      roomCapacityExceeded,
      budgetLow,
      budgetHigh
    };
  }

  /* ------------------------------------------------------------------------
     4. UI MELDINGER (INGEN ALERT/CONFIRM)
     ------------------------------------------------------------------------ */
  function showFeedback(message, isError = false) {
    const banner = document.getElementById('studioFeedbackBanner');
    const textEl = document.getElementById('studioFeedbackText');
    if (!banner || !textEl) return;

    textEl.textContent = message;
    banner.style.backgroundColor = isError ? 'var(--status-err-bg)' : 'var(--status-ok-bg)';
    banner.style.color = isError ? 'var(--status-err-fg)' : 'var(--status-ok-fg)';
    banner.style.borderColor = isError ? 'var(--status-err-fg)' : 'var(--status-ok-fg)';
    banner.classList.remove('hidden');
  }

  /* ------------------------------------------------------------------------
     5. RENDER 3D ISOMETRISK CANVAS-MODELL
     ------------------------------------------------------------------------ */
  function getCladdingPalette(claddingName) {
    switch (claddingName) {
      case 'Stående malmfuru':
        return { wallLight: '#C58B57', wallDark: '#9E6A3B', stroke: '#3D2714' };
      case 'Brent treverk':
        return { wallLight: '#3A3835', wallDark: '#242321', stroke: '#111110' };
      case 'Ubehandlet kjerneved':
        return { wallLight: '#C9C4B8', wallDark: '#A8A295', stroke: '#4A4740' };
      case 'Grankledning i skoggrønn':
      default:
        return { wallLight: '#2E4C39', wallDark: '#1E3527', stroke: '#112017' };
    }
  }

  function renderIsometricCanvas(metrics) {
    const canvas = document.getElementById('isoCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(300, Math.floor(rect.width));
    const height = 460;

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
    ctx.save();
    ctx.scale(dpr, dpr);

    /* Bakgrunn og arkitektonisk hjelperutenett */
    ctx.fillStyle = '#F7F4ED';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height * 0.62;

    const rad = (toSafeNum(state.rotationDeg, 42) * Math.PI) / 180;
    const tilt = 0.52;
    const explodeFactor = clamp(toSafeNum(state.explodePct, 0) / 100, 0, 1);

    const totalSpanX = state.moduleCount * state.moduleWidth;
    const totalSpanY = state.moduleLength;
    const maxDim = Math.max(totalSpanX, totalSpanY, 12);
    const scale = Math.min(width, height) / (maxDim * 1.85);

    function project(x, y, z) {
      const rx = x * Math.cos(rad) - y * Math.sin(rad);
      const ry = x * Math.sin(rad) + y * Math.cos(rad);
      return {
        x: cx + rx * scale,
        y: cy + ry * scale * tilt - z * scale * 0.92,
        depth: ry
      };
    }

    /* Tegn tomteramme / bakkerutenett */
    ctx.strokeStyle = '#DDD7C8';
    ctx.lineWidth = 1;
    const gridLim = Math.ceil(maxDim * 0.85);
    for (let g = -gridLim; g <= gridLim; g += 2) {
      const p1 = project(g, -gridLim, 0);
      const p2 = project(g, gridLim, 0);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      const q1 = project(-gridLim, g, 0);
      const q2 = project(gridLim, g, 0);
      ctx.beginPath();
      ctx.moveTo(q1.x, q1.y);
      ctx.lineTo(q2.x, q2.y);
      ctx.stroke();
    }

    /* Tegn fundamentplate */
    const halfW = totalSpanX / 2;
    const halfL = totalSpanY / 2;
    const baseCorners = [
      project(-halfW - 0.3, -halfL - 0.3, 0),
      project(halfW + 0.3, -halfL - 0.3, 0),
      project(halfW + 0.3, halfL + 0.3, 0),
      project(-halfW - 0.3, halfL + 0.3, 0)
    ];
    ctx.beginPath();
    ctx.moveTo(baseCorners[0].x, baseCorners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(baseCorners[i].x, baseCorners[i].y);
    ctx.closePath();
    ctx.fillStyle = '#E2DDD0';
    ctx.fill();
    ctx.strokeStyle = '#8F897B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const palette = getCladdingPalette(state.cladding);
    const modH = 3.0;
    const explodeGapX = explodeFactor * 1.45;
    const explodeGapZ = explodeFactor * 2.1;

    /* Samle alle moduler og sorter dem etter dybde (Painter's algorithm) */
    const boxes = [];
    for (let f = 0; f < state.floors; f++) {
      for (let m = 0; m < state.moduleCount; m++) {
        const centerOffset = m - (state.moduleCount - 1) / 2;
        const x0 = centerOffset * (state.moduleWidth + explodeGapX) - state.moduleWidth / 2;
        const x1 = x0 + state.moduleWidth;
        const y0 = -halfL;
        const y1 = halfL;
        const z0 = f * (modH + explodeGapZ);
        const z1 = z0 + modH;

        const mid = project((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        boxes.push({
          floorIdx: f,
          modIdx: m,
          label: 'E' + (f + 1) + '·M' + (m + 1),
          x0, x1, y0, y1, z0, z1,
          depth: mid.depth + f * 0.01
        });
      }
    }

    boxes.sort((a, b) => a.depth - b.depth);

    function drawPolygon(pts, fill, stroke, lineW = 1.2) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW;
      ctx.stroke();
    }

    boxes.forEach((b) => {
      /* Eksplodert monteringsanvisning (stiplede kobberlinjer) */
      if (explodeFactor > 0.03) {
        const botCenter = project((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0);
        const modCenter = project((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.z0);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = '#B86B43';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(botCenter.x, botCenter.y);
        ctx.lineTo(modCenter.x, modCenter.y);
        ctx.stroke();
        ctx.restore();
      }

      /* 6 flater per modul, sortert fra lengst bak til fremst */
      const faces = [
        {
          name: 'bottom',
          pts3: [[b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x0, b.y1, b.z0]],
          color: '#D5CFC0'
        },
        {
          name: 'front',
          pts3: [[b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]],
          color: palette.wallLight
        },
        {
          name: 'back',
          pts3: [[b.x1, b.y0, b.z0], [b.x0, b.y0, b.z0], [b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1]],
          color: palette.wallLight
        },
        {
          name: 'left',
          pts3: [[b.x0, b.y0, b.z0], [b.x0, b.y1, b.z0], [b.x0, b.y1, b.z1], [b.x0, b.y0, b.z1]],
          color: palette.wallDark
        },
        {
          name: 'right',
          pts3: [[b.x1, b.y1, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1]],
          color: palette.wallDark
        },
        {
          name: 'top',
          pts3: [[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]],
          color: '#EAE5D9'
        }
      ];

      faces.forEach((f) => {
        f.pts2 = f.pts3.map((p) => project(p[0], p[1], p[2]));
        f.depth = f.pts2.reduce((acc, p) => acc + p.depth, 0) / 4;
      });

      faces.sort((a, bFace) => a.depth - bFace.depth);

      faces.forEach((f) => {
        drawPolygon(f.pts2, f.color, palette.stroke, 1.3);
      });

      /* Modul-ID-etikett på toppskive */
      const topMid = project((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.z1);
      ctx.fillStyle = '#141615';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, topMid.x, topMid.y + 4);
    });

    /* Tegn takkonstruksjon (løftes opp ved eksplodert visning) */
    const roofBaseZ = state.floors * modH + (state.floors - 1) * explodeGapZ + explodeFactor * 2.4;
    const totalHalfSpanX = (state.moduleCount * state.moduleWidth + (state.moduleCount - 1) * explodeGapX) / 2;

    if (state.roofType === 'saltak') {
      const ridgeH = 2.1;
      const slope1 = [
        project(-totalHalfSpanX - 0.25, -halfL - 0.25, roofBaseZ),
        project(0, -halfL - 0.25, roofBaseZ + ridgeH),
        project(0, halfL + 0.25, roofBaseZ + ridgeH),
        project(-totalHalfSpanX - 0.25, halfL + 0.25, roofBaseZ)
      ];
      const slope2 = [
        project(totalHalfSpanX + 0.25, -halfL - 0.25, roofBaseZ),
        project(0, -halfL - 0.25, roofBaseZ + ridgeH),
        project(0, halfL + 0.25, roofBaseZ + ridgeH),
        project(totalHalfSpanX + 0.25, halfL + 0.25, roofBaseZ)
      ];
      const d1 = slope1.reduce((s, p) => s + p.depth, 0);
      const d2 = slope2.reduce((s, p) => s + p.depth, 0);
      if (d1 < d2) {
        drawPolygon(slope1, 'rgba(35, 62, 46, 0.85)', '#141615', 1.5);
        drawPolygon(slope2, 'rgba(184, 107, 67, 0.88)', '#141615', 1.5);
      } else {
        drawPolygon(slope2, 'rgba(35, 62, 46, 0.85)', '#141615', 1.5);
        drawPolygon(slope1, 'rgba(184, 107, 67, 0.88)', '#141615', 1.5);
      }
    } else if (state.roofType === 'pulttak') {
      const highH = 1.6;
      const pultPts = [
        project(-totalHalfSpanX - 0.25, -halfL - 0.25, roofBaseZ + highH),
        project(totalHalfSpanX + 0.25, -halfL - 0.25, roofBaseZ + 0.2),
        project(totalHalfSpanX + 0.25, halfL + 0.25, roofBaseZ + 0.2),
        project(-totalHalfSpanX - 0.25, halfL + 0.25, roofBaseZ + highH)
      ];
      drawPolygon(pultPts, 'rgba(184, 107, 67, 0.86)', '#141615', 1.5);
    } else {
      /* Flatt tak / takkassett */
      const flatPts = [
        project(-totalHalfSpanX - 0.15, -halfL - 0.15, roofBaseZ + 0.35),
        project(totalHalfSpanX + 0.15, -halfL - 0.15, roofBaseZ + 0.35),
        project(totalHalfSpanX + 0.15, halfL + 0.15, roofBaseZ + 0.35),
        project(-totalHalfSpanX - 0.15, halfL + 0.15, roofBaseZ + 0.35)
      ];
      drawPolygon(flatPts, 'rgba(42, 46, 44, 0.84)', '#141615', 1.5);
    }

    /* Teknisk informasjonsstempel øverst i venstre hjørne på Canvas */
    ctx.fillStyle = '#141615';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      'MODULSYSTEM: ' + state.moduleCount + ' × ' + state.moduleWidth.toFixed(1) + 'm × ' + state.moduleLength.toFixed(1) + 'm (' + state.floors + ' ETG)',
      16,
      24
    );
    ctx.fillStyle = '#4A4F4C';
    ctx.fillText(
      'FOTAVTRYKK: ' + metrics.footprintArea.toFixed(1) + ' m² // SAMLET MODULAREAL: ' + metrics.grossModuleArea.toFixed(1) + ' m²',
      16,
      42
    );

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     6. RENDER 2D PLANTEGNINGSSKISSE (SIKKER SVG UTEN INNERHTML)
     ------------------------------------------------------------------------ */
  function createSvgEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    return el;
  }

  function renderFloorplanSvg() {
    const svg = document.getElementById('floorplanSvg');
    if (!svg) return;

    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }

    const totalW = round1(state.moduleCount * state.moduleWidth);
    const totalL = round1(state.moduleLength);

    /* Bakgrunn */
    svg.appendChild(createSvgEl('rect', { x: 0, y: 0, width: 760, height: 440, fill: '#FAF8F3' }));

    const floorsToDraw = state.floors === 2 ? [1, 2] : [1];
    const panelWidth = state.floors === 2 ? 340 : 660;

    floorsToDraw.forEach((flNum, idx) => {
      const offsetX = state.floors === 2 ? (idx === 0 ? 35 : 400) : 50;
      const offsetY = 52;
      const availW = panelWidth;
      const availH = 330;

      const scale = Math.min(availW / totalW, availH / totalL);
      const drawW = totalW * scale;
      const drawH = totalL * scale;
      const startX = offsetX + (availW - drawW) / 2;
      const startY = offsetY + (availH - drawH) / 2;

      /* Etasjetittel */
      const title = createSvgEl('text', {
        x: startX,
        y: startY - 14,
        'font-family': 'monospace',
        'font-size': '12',
        'font-weight': 'bold',
        fill: '#1B3024'
      });
      title.textContent = flNum + '. ETASJE (' + formatNoNum(totalW) + ' m × ' + formatNoNum(totalL) + ' m)';
      svg.appendChild(title);

      /* Ytterveggsramme */
      svg.appendChild(createSvgEl('rect', {
        x: startX,
        y: startY,
        width: drawW,
        height: drawH,
        fill: '#FFFFFF',
        stroke: '#141615',
        'stroke-width': 3
      }));

      /* Romfordeling på etasjen (Horisontale bånd proporsjonalt med areal) */
      const floorRooms = state.rooms.filter((r) => (state.floors === 2 ? Number(r.floor) === flNum : true));
      const sumArea = floorRooms.reduce((acc, r) => acc + Math.max(1, toSafeNum(r.area, 1)), 0);

      let curY = startY;
      floorRooms.forEach((rm, rIdx) => {
        const ratio = Math.max(1, toSafeNum(rm.area, 1)) / Math.max(1, sumArea);
        const rmH = rIdx === floorRooms.length - 1 ? (startY + drawH - curY) : drawH * ratio;

        svg.appendChild(createSvgEl('rect', {
          x: startX + 2,
          y: curY + 2,
          width: Math.max(4, drawW - 4),
          height: Math.max(4, rmH - 4),
          fill: rIdx % 2 === 0 ? '#F4F1EA' : '#EFECE4',
          stroke: '#9A9486',
          'stroke-width': 1
        }));

        const label = createSvgEl('text', {
          x: startX + 12,
          y: curY + Math.min(22, Math.max(14, rmH / 2 + 4)),
          'font-family': 'sans-serif',
          'font-size': '11',
          'font-weight': '600',
          fill: '#141615'
        });
        label.textContent = rm.name + ' (' + formatNoNum(rm.area, 1) + ' m²)';
        svg.appendChild(label);

        curY += rmH;
      });

      /* Stiplede modulskjøter (M1, M2, ...) */
      const modPxW = drawW / state.moduleCount;
      for (let m = 0; m < state.moduleCount; m++) {
        const mx = startX + m * modPxW;
        if (m > 0) {
          svg.appendChild(createSvgEl('line', {
            x1: mx,
            y1: startY - 6,
            x2: mx,
            y2: startY + drawH + 6,
            stroke: '#B86B43',
            'stroke-width': 2,
            'stroke-dasharray': '5,4'
          }));
        }
        const mTag = createSvgEl('text', {
          x: mx + modPxW / 2,
          y: startY + drawH + 20,
          'text-anchor': 'middle',
          'font-family': 'monospace',
          'font-size': '10',
          fill: '#944F2B'
        });
        mTag.textContent = 'M' + (m + 1) + ' (' + formatNoNum(state.moduleWidth) + 'm)';
        svg.appendChild(mTag);
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. RENDER ROMPROGRAM-LISTE & LOKALT LAGREDE PROSJEKTER
     ------------------------------------------------------------------------ */
  function renderRoomProgramList() {
    const listEl = document.getElementById('roomProgramList');
    const badgeEl = document.getElementById('roomCountBadge');
    if (!listEl) return;

    while (listEl.firstChild) {
      listEl.removeChild(listEl.firstChild);
    }

    if (badgeEl) {
      badgeEl.textContent = state.rooms.length + ' rom';
    }

    const isBirom = name => /^(bod|gang|entr|wc|toalett|vask|teknisk|hall)/i.test(String(name || ''));
    state.rooms.forEach(r => {
      if (typeof r.windowAreaM2 !== 'number' || !Number.isFinite(r.windowAreaM2)) {
        r.windowAreaM2 = isBirom(r.name) ? 0 : Math.ceil((0.07 * Math.max(1, r.area)) / 0.68);
      }
    });
    const daylightRes = (typeof Regulation !== 'undefined' && typeof Regulation.evaluateDaylight === 'function')
      ? Regulation.evaluateDaylight({
          rooms: state.rooms.map(r => ({ name: r.name, area: r.area, floor: r.floor, windowAreaM2: r.windowAreaM2 }))
        })
      : null;

    state.rooms.forEach((room, idx) => {
      const li = document.createElement('li');
      li.className = 'room-item';

      /* Romnavn input */
      const nameInp = document.createElement('input');
      nameInp.type = 'text';
      nameInp.className = 'input-control';
      nameInp.style.minHeight = '36px';
      nameInp.style.padding = '0.25rem 0.45rem';
      nameInp.value = room.name;
      nameInp.setAttribute('aria-label', 'Navn på rom ' + (idx + 1));
      nameInp.addEventListener('input', () => {
        const val = nameInp.value.trim();
        if (val) {
          room.name = val.slice(0, 40);
          renderFloorplanSvg();
          updateAdvisorContext();
          studioUserTouched = true;
          pushToProjectStore({ silent: true });
        }
      });

      /* Areal input */
      const areaInp = document.createElement('input');
      areaInp.type = 'number';
      areaInp.className = 'input-control mono-val';
      areaInp.style.minHeight = '36px';
      areaInp.style.padding = '0.25rem 0.35rem';
      areaInp.min = '1';
      areaInp.max = '300';
      areaInp.step = '0.5';
      areaInp.value = String(room.area);
      areaInp.setAttribute('aria-label', 'Areal i kvadratmeter for ' + room.name);
      areaInp.addEventListener('change', () => {
        const parsed = toSafeNum(areaInp.value, room.area);
        room.area = clamp(round1(parsed), 1, 300);
        areaInp.value = String(room.area);
        studioUserTouched = true;
        syncAllViews();
      });

      /* Etasje velger */
      const floorSel = document.createElement('select');
      floorSel.className = 'select-control';
      floorSel.style.minHeight = '36px';
      floorSel.style.padding = '0.2rem 0.25rem';
      floorSel.setAttribute('aria-label', 'Etasje for ' + room.name);

      const opt1 = document.createElement('option');
      opt1.value = '1';
      opt1.textContent = '1. etg';
      floorSel.appendChild(opt1);

      if (state.floors === 2) {
        const opt2 = document.createElement('option');
        opt2.value = '2';
        opt2.textContent = '2. etg';
        floorSel.appendChild(opt2);
      }

      floorSel.value = state.floors === 2 ? String(room.floor) : '1';
      floorSel.disabled = state.floors === 1;
      floorSel.addEventListener('change', () => {
        room.floor = Number(floorSel.value) === 2 ? 2 : 1;
        studioUserTouched = true;
        syncAllViews();
      });

      /* Faktisk vindusglass (m²) */
      const winInp = document.createElement('input');
      winInp.type = 'number';
      winInp.className = 'input-control mono-val';
      winInp.style.minHeight = '36px';
      winInp.style.padding = '0.25rem 0.35rem';
      winInp.min = '0';
      winInp.max = '40';
      winInp.step = '0.2';
      winInp.value = String(room.windowAreaM2);
      winInp.title = 'Faktisk glassareal (m²) i ' + room.name;
      winInp.setAttribute('aria-label', 'Glassareal i m² for ' + room.name);
      winInp.addEventListener('change', () => {
        room.windowAreaM2 = clamp(round1(toSafeNum(winInp.value, room.windowAreaM2)), 0, 40);
        studioUserTouched = true;
        syncAllViews();
      });

      /* Slett-knapp */
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-sm';
      delBtn.style.minHeight = '36px';
      delBtn.style.minWidth = '32px';
      delBtn.style.padding = '0.2rem';
      delBtn.textContent = '×';
      delBtn.title = 'Fjern rom';
      delBtn.setAttribute('aria-label', 'Slett ' + room.name);
      delBtn.addEventListener('click', () => {
        if (state.rooms.length <= 1) {
          showFeedback('Romprogrammet må ha minst ett rom.', true);
          return;
        }
        state.rooms.splice(idx, 1);
        studioUserTouched = true;
        syncAllViews();
      });

      const dayEl = document.createElement('span');
      const dr = daylightRes && daylightRes.rooms[idx];
      const birom = isBirom(room.name);
      dayEl.className = 'room-daylight-badge' + (birom ? ' birom' : (dr && !dr.compliant ? ' fail' : ''));
      dayEl.title = !birom && dr
        ? `TEK17 § 13-7: har ${dr.actualGlassM2} m², krav minst ${dr.requiredGlassM2} m²`
        : 'Birom (unntatt varig opphold)';
      dayEl.textContent = dr ? (!birom ? (dr.compliant ? '✓ ' : '⚠ ') + dr.requiredGlassM2 + 'm²' : 'Birom') : '–';

      li.appendChild(nameInp);
      li.appendChild(areaInp);
      li.appendChild(floorSel);
      li.appendChild(winInp);
      li.appendChild(dayEl);
      li.appendChild(delBtn);
      listEl.appendChild(li);
    });

    const summaryEl = document.getElementById('studioDaylightSummary');
    if (summaryEl && daylightRes) {
      const habRooms = daylightRes.rooms.filter(r => !isBirom(r.name));
      const totalReq = round1(habRooms.reduce((sum, r) => sum + r.requiredGlassM2, 0));
      const totalAct = round1(habRooms.reduce((sum, r) => sum + r.actualGlassM2, 0));
      const failCnt = habRooms.filter(r => !r.compliant).length;
      summaryEl.innerHTML = '<strong>TEK17 § 13-7 Dagslys (glass / rom):</strong> ' +
        'Samlet glass <b>' + totalAct + ' / ' + totalReq + ' m²</b> ' +
        (failCnt === 0 ? '<span style="color:var(--status-ok-fg)">✓ Alle rom for varig opphold oppfyller krav</span>' : '<span style="color:var(--status-err-fg)">⚠ ' + failCnt + ' rom under krav</span>');
    }
  }

  /* ------------------------------------------------------------------------
     8. REGELBASERT KONTEKSTBEVISST PROSJEKTVEILEDER
     ------------------------------------------------------------------------ */
  function buildAdvisorAssessment(metrics, customUserQuestion) {
    const notes = [];
    const questions = [];

    /* 1. Vurdering av tomteutnyttelse */
    if (metrics.utilizationExceeded) {
      notes.push(
        'OBS — Fotavtrykk overstiger oppgitt ramme: Modulenes utvendige fotavtrykk (' +
        formatNoNum(metrics.footprintArea) + ' m²) er større enn din oppgitte grense på ' +
        formatNoNum(metrics.maxAllowedFootprint) + ' m² (' + formatNoNum(metrics.maxUtilizationPct, 0) +
        ' % av ' + formatNoNum(metrics.plotArea, 0) + ' m²). Vurder å redusere antall moduler i bredden eller gå fra 1 til 2 etasjer.'
      );
    } else {
      notes.push(
        'Tomteutnyttelse: Utvendig fotavtrykk er ' + formatNoNum(metrics.footprintArea) +
        ' m² (' + formatNoNum(metrics.utilizationPct) + ' % av tomten), som ligger innenfor din oppgitte maksgrense (' +
        formatNoNum(metrics.maxAllowedFootprint) + ' m²).'
      );
    }

    /* 2. Vurdering av romprogram mot modulkapasitet */
    if (metrics.roomCapacityExceeded) {
      notes.push(
        'Romprogram vs. modulvolum: Summen av ønskede rom (' + formatNoNum(metrics.roomProgramArea) +
        ' m²) overstiger veiledende netto kapasitet (~' + formatNoNum(metrics.estimatedUsableArea) +
        ' m² etter fradrag for yttervegger og modulskjøter). Øk modullengde/antall moduler, eller stram inn romarealene.'
      );
    } else {
      const margin = round1(metrics.estimatedUsableArea - metrics.roomProgramArea);
      notes.push(
        'Arealbalanse: Romprogrammet utgjør ' + formatNoNum(metrics.roomProgramArea) +
        ' m² av ca. ' + formatNoNum(metrics.estimatedUsableArea) +
        ' m² veiledende netto ramme. Det gir ' + formatNoNum(margin) + ' m² til innervegger, sjakter og kommunikasjon/trapp.'
      );
    }

    /* 3. Vurdering av moduldimensjoner og transport fra Grenstøl */
    if (state.moduleWidth >= 4.0) {
      notes.push(
        'Transport og bredde: Du har valgt ' + formatNoNum(state.moduleWidth) +
        ' m modulbredde. Bredder over 3.8 m krever nøye sjekk av veibredde, svingradius og følgebil fra fabrikken på Grenstøl til byggeplass.'
      );
      questions.push('Er adkomstveien frem til tomten bred nok for modulbredde på ' + formatNoNum(state.moduleWidth) + ' m og oppstilling av mobilkran?');
    } else {
      questions.push('Ønsker dere å samle våtrom (bad/vaskerom/kjøkken) innenfor samme modul fra Grenstøl for å minimere rørkoblinger på byggeplass?');
    }

    if (state.floors === 2) {
      questions.push('Hvilken modul (M1–M' + state.moduleCount + ') skal romme trappeløpet mellom 1. og 2. etasje slik at utveksling i bjelkelaget blir rasjonell?');
    } else {
      questions.push('Har tomten flatt terreng som passer for plate på mark, eller skrått terreng der underetasje/peler bør vurderes med arkitekt?');
    }

    /* Svar på eventuelt konkret spørsmål fra brukeren */
    let directReply = null;
    if (customUserQuestion) {
      const qLower = customUserQuestion.toLowerCase();
      if (qLower.includes('transport') || qLower.includes('bredde') || qLower.includes('kran')) {
        directReply =
          'Ved produksjon på Grenstøl i Tvedestrand transporteres boligmoduler på bil til byggeplass. Med ' +
          state.moduleCount + ' moduler à ' + formatNoNum(state.moduleWidth) + ' × ' + formatNoNum(state.moduleLength) +
          ' m bør kranoppstillingsplass og bæreevne på adkomstvei avklares tidlig. Dersom kranbil ikke kommer frem, kan samme arkitektur leveres som bygningselementer eller precut.';
      } else if (qLower.includes('leveranse') || qLower.includes('element') || qLower.includes('precut')) {
        directReply =
          'Valgt nivå nå er "' + state.deliveryLevel + '". Rommoduler gir høyest ferdigstillelsesgrad innendørs på Grenstøl. Bygningselementer passer godt ved store spenn eller spesiell takgeometri, mens precut velges når man vil bygge på stedet med ferdigkappede trepakker.';
      } else if (qLower.includes('rom') || qLower.includes('areal') || qLower.includes('bra')) {
        directReply =
          'Utvendig modulareal er ' + formatNoNum(metrics.grossModuleArea) +
          ' m², mens summen av romprogrammet ditt er ' + formatNoNum(metrics.roomProgramArea) +
          ' m². Merk at utvendig modulgeometri inkluderer yttervegger og skjøter og derfor ikke skal forveksles med TEK17 BRA.';
      } else {
        directReply =
          'Notert for "' + state.projectName + '" (' + state.moduleCount + ' moduler × ' + state.floors +
          ' etg, ' + state.roofType + '). Ta dette punktet med i prosjektbriefen til arkitektavdelingen for detaljprosjektering.';
      }
    }

    return { notes, questions, directReply };
  }

  function appendAdvisorMessage(senderLabel, paragraphs, isUser = false) {
    const container = document.getElementById('advisorConversation');
    if (!container) return;

    const box = document.createElement('div');
    box.className = 'advisor-msg' + (isUser ? ' advisor-msg-user' : '');

    const meta = document.createElement('div');
    meta.className = 'advisor-msg-meta';
    meta.textContent = senderLabel;
    box.appendChild(meta);

    paragraphs.forEach((txt) => {
      const p = document.createElement('p');
      p.style.marginBottom = '0.35rem';
      p.textContent = txt;
      box.appendChild(p);
    });

    container.appendChild(box);
    container.scrollTop = container.scrollHeight;
  }

  function updateAdvisorContext(customUserQuestion) {
    const container = document.getElementById('advisorConversation');
    if (!container) return;

    const metrics = calculate(state);
    const assessment = buildAdvisorAssessment(metrics, customUserQuestion);

    if (!customUserQuestion) {
      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
    } else {
      appendAdvisorMessage('BRUKERSPØRSMÅL', [customUserQuestion], true);
    }

    const lines = [];
    if (assessment.directReply) {
      lines.push(assessment.directReply);
    }
    assessment.notes.forEach((n) => lines.push('• ' + n));
    lines.push('Relevante arkitektspørsmål for videre skissefase:');
    assessment.questions.forEach((q) => lines.push('? ' + q));

    appendAdvisorMessage('LOKAL PROSJEKTVEILEDER — REGELBASERT ANALYSE', lines, false);
  }

  /* Valgfri manuell sjekk av same-origin POST /api/architect */
  async function checkSameOriginArchitectEndpoint() {
    const statusEl = document.getElementById('advisorEndpointStatus');
    const badgeEl = document.getElementById('aiConnectionBadge');
    if (statusEl) statusEl.textContent = 'Kontakter POST /api/architect ...';

    try {
      const metrics = calculate(state);
      const response = await fetch('/api/architect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: state,
          metrics: metrics
        })
      });

      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }
      const data = await response.json();
      if (data && typeof data.reply === 'string') {
        state.aiConnected = true;
        if (statusEl) statusEl.textContent = 'Tilkoblet same-origin /api/architect';
        if (badgeEl) {
          badgeEl.textContent = 'Same-origin AI tilkoblet';
          badgeEl.className = 'status-pill pill-ok';
        }
        appendAdvisorMessage('SERVER-ARKITEKT (/api/architect)', [data.reply], false);
        return;
      }
      throw new Error('Uventet responsformat');
    } catch (err) {
      state.aiConnected = false;
      if (statusEl) {
        statusEl.textContent = 'AI ikke tilkoblet (Ingen backend på /api/architect — bruker lokal regelmotor)';
      }
      if (badgeEl) {
        badgeEl.textContent = 'AI ikke tilkoblet // Lokal regelmotor';
        badgeEl.className = 'status-pill pill-offline';
      }
      appendAdvisorMessage(
        'SYSTEMSTATUS // /api/architect',
        [
          'Same-origin endepunktet POST /api/architect svarte ikke (forventet når du kjører statisk HTML uten backend).',
          'Lokal regelbasert prosjektveileder fortsetter å analysere prosjektvalgene dine 100 % offline.'
        ],
        false
      );
    }
  }

  /* ------------------------------------------------------------------------
     9. SYNKRONISER ALLE VISNINGER OG METRIKKER
     ------------------------------------------------------------------------ */
  function syncInputsFromState() {
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = String(v);
    };
    setVal('inpProjectName', state.projectName);
    setVal('selDeliveryLevel', state.deliveryLevel);
    setVal('inpPlotArea', state.plotArea);
    setVal('inpMaxUtil', state.maxUtilizationPct);
    setVal('inpModuleCount', state.moduleCount);
    setVal('selFloors', state.floors);
    setVal('inpModuleWidth', state.moduleWidth);
    setVal('inpModuleLength', state.moduleLength);
    setVal('selRoofType', state.roofType);
    setVal('selCladding', state.cladding);
    setVal('inpRateLow', state.userRateLow);
    setVal('inpRateHigh', state.userRateHigh);
    setVal('inpSiteFixedCost', state.userSiteCost);
    setVal('inpRotation', state.rotationDeg);
    setVal('inpExplode', state.explodePct);
  }

  function syncAllViews(opts = {}) {
    /* Sørg for at ingen rom ligger i 2. etasje hvis bruker bytter til 1 etasje */
    if (state.floors === 1) {
      state.rooms.forEach((r) => { r.floor = 1; });
    }

    const m = calculate(state);

    /* Oppdater tekstverdier ved slidere */
    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setTxt('valModuleCount', state.moduleCount + ' stk');
    setTxt('valModuleWidth', formatNoNum(state.moduleWidth) + ' m');
    setTxt('valModuleLength', formatNoNum(state.moduleLength) + ' m');
    setTxt('valRotation', state.rotationDeg + '°');
    setTxt('valExplode', state.explodePct + ' %');
    setTxt('activeDeliveryBadge', 'Leveranse: ' + state.deliveryLevel);
    setTxt(
      'viewportModelTitle',
      state.moduleCount + ' moduler × ' + state.floors + ' etg — ' +
      state.roofType.charAt(0).toUpperCase() + state.roofType.slice(1) + ' (' + state.cladding + ')'
    );

    /* Oppdater topp-nøkkeltall */
    setTxt('metricFootprint', formatNoNum(m.footprintArea) + ' m²');
    setTxt('metricFootprintSub', state.moduleCount + ' × (' + formatNoNum(state.moduleWidth) + ' × ' + formatNoNum(state.moduleLength) + ' m) utvendig');

    setTxt('metricGrossArea', formatNoNum(m.grossModuleArea) + ' m²');
    setTxt('metricGrossSub', 'Fordelt på ' + state.floors + ' etg (' + m.totalModules + ' moduler totalt)');

    setTxt('metricUtilization', formatNoNum(m.utilizationPct) + ' %');
    const utilSubEl = document.getElementById('metricUtilizationSub');
    if (utilSubEl) {
      utilSubEl.textContent = m.utilizationExceeded
        ? 'OVERSKREDET: Maks ' + formatNoNum(state.maxUtilizationPct, 0) + ' % (' + formatNoNum(m.maxAllowedFootprint) + ' m²)'
        : 'Innenfor maks ' + formatNoNum(state.maxUtilizationPct, 0) + ' % (' + formatNoNum(m.maxAllowedFootprint) + ' m²)';
      utilSubEl.style.color = m.utilizationExceeded ? 'var(--status-err-fg)' : 'var(--ink-muted)';
    }

    setTxt('metricRoomSum', formatNoNum(m.roomProgramArea) + ' m²');
    const roomSubEl = document.getElementById('metricRoomSub');
    if (roomSubEl) {
      roomSubEl.textContent = m.roomCapacityExceeded
        ? 'Overstiger veiledende ramme (~' + formatNoNum(m.estimatedUsableArea) + ' m²)'
        : 'Veiledende netto ramme: ~' + formatNoNum(m.estimatedUsableArea) + ' m²';
      roomSubEl.style.color = m.roomCapacityExceeded ? 'var(--status-err-fg)' : 'var(--ink-muted)';
    }

    /* Oppdater brukerens budsjettintervall */
    setTxt('budgetIntervalDisplay', formatCurrency(m.budgetLow) + ' – ' + formatCurrency(m.budgetHigh));
    setTxt(
      'budgetSubDisplay',
      'Beregnet av ' + formatNoNum(m.grossModuleArea) + ' m² brutto modulareal × dine satser + fastpost (' + formatCurrency(state.userSiteCost) + ').'
    );

    /* Oppdater sjekkliste-punkt 1 (Utnyttelsesgrad) */
    const regBadgeUtil = document.getElementById('regBadgeUtil');
    const regTextUtil = document.getElementById('regTextUtil');
    if (regBadgeUtil && regTextUtil) {
      if (m.utilizationExceeded) {
        regBadgeUtil.className = 'status-pill pill-err';
        regBadgeUtil.textContent = 'Overskrider egen grense';
        regTextUtil.textContent =
          'Fotavtrykk (' + formatNoNum(m.footprintArea) + ' m²) overstiger din oppgitte maksgrense (' + formatNoNum(m.maxAllowedFootprint) + ' m²).';
      } else {
        regBadgeUtil.className = 'status-pill pill-ok';
        regBadgeUtil.textContent = 'Innenfor egne tall';
        regTextUtil.textContent =
          'Fotavtrykk (' + formatNoNum(m.footprintArea) + ' m²) er innenfor oppgitt ramme (' + formatNoNum(m.maxAllowedFootprint) + ' m²).';
      }
    }

    renderRoomProgramList();
    renderIsometricCanvas(m);
    renderFloorplanSvg();
    updateAdvisorContext();
    if (studioUserTouched && !applyingProjectStore && !opts.skipStorePush) {
      pushToProjectStore({ silent: true });
    } else {
      refreshProjectStoreBar();
    }
  }

  /* ------------------------------------------------------------------------
     10. LOKAL LAGRING (LOCALSTORAGE), JSON EKSPORT/IMPORT & PROSJEKTBRIEF
     ------------------------------------------------------------------------ */
  function getSavedProjects() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function renderSavedProjectsList() {
    const listEl = document.getElementById('savedProjectsList');
    if (!listEl) return;
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

    const saved = getSavedProjects();
    if (saved.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.style.padding = '0.65rem';
      emptyLi.style.fontSize = '0.8rem';
      emptyLi.style.color = 'var(--ink-muted)';
      emptyLi.textContent = 'Ingen lokalt lagrede prosjekter ennå. Klikk «Lagre lokalt» i verktøylinjen.';
      listEl.appendChild(emptyLi);
      return;
    }

    saved.forEach((entry, idx) => {
      const li = document.createElement('li');
      li.style.display = 'flex';
      li.style.justifyContent = 'space-between';
      li.style.alignItems = 'center';
      li.style.padding = '0.5rem 0.65rem';
      li.style.borderBottom = '1px solid var(--hairline)';
      li.style.gap = '0.5rem';

      const info = document.createElement('div');
      const title = document.createElement('div');
      title.style.fontWeight = '600';
      title.style.fontSize = '0.82rem';
      title.textContent = entry.projectName || 'Uten navn';

      const sub = document.createElement('div');
      sub.className = 'mono-label';
      sub.style.fontSize = '0.68rem';
      sub.textContent = (entry.savedAt || '') + ' · ' + entry.moduleCount + ' mod × ' + entry.floors + ' etg';

      info.appendChild(title);
      info.appendChild(sub);

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '0.35rem';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-sm';
      loadBtn.textContent = 'Last inn';
      loadBtn.addEventListener('click', () => {
        const check = validateProject(entry);
        if (!check.valid) {
          showFeedback('Kunne ikke laste lagret prosjekt: ' + check.errors.join(' '), true);
          return;
        }
        Object.assign(state, check.sanitized);
        studioUserTouched = true;
        syncInputsFromState();
        syncAllViews();
        showFeedback('Lastet inn prosjektet «' + state.projectName + '».', false);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-sm';
      delBtn.textContent = 'Slett';
      delBtn.addEventListener('click', () => {
        const current = getSavedProjects();
        current.splice(idx, 1);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
        renderSavedProjectsList();
        showFeedback('Slettet lagret utkast.', false);
      });

      actions.appendChild(loadBtn);
      actions.appendChild(delBtn);

      li.appendChild(info);
      li.appendChild(actions);
      listEl.appendChild(li);
    });
  }

  function saveCurrentProjectLocally() {
    const check = validateProject(state);
    if (!check.valid) {
      showFeedback('Kan ikke lagre ugyldig prosjekt: ' + check.errors.join(' '), true);
      return;
    }
    try {
      const list = getSavedProjects();
      const copy = Object.assign({}, check.sanitized, {
        savedAt: new Date().toLocaleDateString('nb-NO')
      });
      list.unshift(copy);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
      renderSavedProjectsList();
      studioUserTouched = true;
      pushToProjectStore({ silent: true });
      showFeedback('Prosjektet «' + state.projectName + '» er lagret lokalt og synkronisert til ProjectStore.', false);
    } catch (e) {
      showFeedback('Kunne ikke lagre til localStorage.', true);
    }
  }

  function triggerDownload(filename, mimeType, content) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportProjectJson() {
    const check = validateProject(state);
    if (!check.valid) {
      showFeedback('Valideringsfeil før eksport: ' + check.errors.join(' '), true);
      return;
    }
    const payload = JSON.stringify(check.sanitized, null, 2);
    const safeSlug = state.projectName.toLowerCase().replace(/[^a-z0-9æøå]+/g, '-').replace(/^-|-$/g, '') || 'lindal-prosjekt';
    triggerDownload(safeSlug + '.json', 'application/json', payload);
    showFeedback('Eksporterte prosjektfil (' + safeSlug + '.json).', false);
  }

  function generateProjectBriefText() {
    const m = calculate(state);
    const lines = [
      '====================================================================',
      'LINDAL MODUL — STUDIO // PROSJEKTBRIEF (TIDLIGFASE KONSEPTUTKAST)',
      '====================================================================',
      'Merk: Dette dokumentet er generert i et uavhengig konseptverktøy.',
      'Det utgjør ikke et offisielt pristilbud eller byggemeldingstegning.',
      '',
      '1. PROSJEKTIDENTITET & VALGT LEVERANSENIVÅ',
      '--------------------------------------------------------------------',
      'Prosjektnavn:          ' + state.projectName,
      'Leveransenivå:         ' + state.deliveryLevel,
      'Produksjonssted:       Grenstøl i Tvedestrand (Lindal Modul AS)',
      'Arkitekturfaglig:      Egen arkitektavdeling (fusjonert m/ Halvorsen Arkitekter)',
      '',
      '2. MODULGEOMETRI & KONSTRUKTIVE VALG',
      '--------------------------------------------------------------------',
      'Antall moduler/etg:    ' + state.moduleCount + ' stk',
      'Moduldimensjon:        ' + formatNoNum(state.moduleWidth) + ' m bredde × ' + formatNoNum(state.moduleLength) + ' m lengde',
      'Antall etasjer:        ' + state.floors + ' (' + m.totalModules + ' moduler totalt)',
      'Takform:               ' + state.roofType,
      'Utvendig trekledning:  ' + state.cladding,
      '',
      '3. AREAL- OG TOMTEOPPSTILLING (IKKE TEK17 BRA)',
      '--------------------------------------------------------------------',
      'Oppgitt tomteareal:    ' + formatNoNum(state.plotArea) + ' m²',
      'Brukerens maksgrense:  ' + formatNoNum(state.maxUtilizationPct) + ' % (' + formatNoNum(m.maxAllowedFootprint) + ' m²)',
      'Utvendig fotavtrykk:   ' + formatNoNum(m.footprintArea) + ' m² (' + formatNoNum(m.utilizationPct) + ' %)',
      'Samlet modulareal:     ' + formatNoNum(m.grossModuleArea) + ' m² (utvendig brutto)',
      'Veiledende netto:      ~' + formatNoNum(m.estimatedUsableArea) + ' m²',
      'Sum romprogram:        ' + formatNoNum(m.roomProgramArea) + ' m²',
      '',
      '4. SPESIFISERT ROMPROGRAM',
      '--------------------------------------------------------------------'
    ];

    state.rooms.forEach((r, idx) => {
      lines.push((idx + 1) + '. ' + r.name + ' — ' + formatNoNum(r.area) + ' m² (' + r.floor + '. etasje)');
    });

    lines.push(
      '',
      '5. BRUKERDEFINERT KOSTNADSRAMME (EGNE SATSER — IKKE LINDAL-PRISER)',
      '--------------------------------------------------------------------',
      'Brukerens lav sats:    ' + formatCurrency(state.userRateLow) + ' / m²',
      'Brukerens høy sats:    ' + formatCurrency(state.userRateHigh) + ' / m²',
      'Fastpost tomt/grunn:   ' + formatCurrency(state.userSiteCost),
      'Beregnet intervall:    ' + formatCurrency(m.budgetLow) + ' – ' + formatCurrency(m.budgetHigh),
      '',
      '6. REGULATORISK STATUS (MÅ KONTROLLERES AV ANSVARLIG PROSJEKTERENDE)',
      '--------------------------------------------------------------------',
      '- Reguleringsplan, gesims- og mønehøyde: IKKE KONTROLLERT',
      '- Nabogrenser (PBL § 29-4) og byggegrenser: IKKE KONTROLLERT',
      '- Terreng, grunnforhold og kranadkomst: IKKE KONTROLLERT',
      '- Lokale solforhold og TEK17 energiberegning: IKKE KONTROLLERT',
      '- Byggesøknad og ansvarsrett: IKKE KONTROLLERT',
      '===================================================================='
    );

    return lines.join('\n');
  }

  /* ------------------------------------------------------------------------
     11. INNEBYGD TESTHARNESS (EKSPONERT PÅ WINDOW.LINDALSTUDIO)
     ------------------------------------------------------------------------ */
  function runTests() {
    const results = [];
    function assert(name, condition, details) {
      results.push({
        name,
        passed: Boolean(condition),
        details: details || (condition ? 'OK' : 'Feilet')
      });
    }

    /* Test 1: Fotavtrykk og brutto modulareal beregnes eksakt */
    const calc1 = calculate({
      moduleCount: 3,
      moduleWidth: 3.6,
      moduleLength: 10.0,
      floors: 2,
      plotArea: 600,
      maxUtilizationPct: 25,
      userRateLow: 30000,
      userRateHigh: 40000,
      userSiteCost: 500000,
      rooms: [{ id: '1', name: 'Stue', area: 40, floor: 1 }]
    });
    assert(
      'Test 1: Beregning av utvendig fotavtrykk (3 × 3.6m × 10.0m = 108.0 m²)',
      calc1.footprintArea === 108.0 && calc1.grossModuleArea === 216.0,
      'Fotavtrykk=' + calc1.footprintArea + ' m², Brutto=' + calc1.grossModuleArea + ' m²'
    );

    /* Test 2: Deteksjon av overskredet tomteutnyttelse */
    const calc2 = calculate({
      moduleCount: 4,
      moduleWidth: 4.0,
      moduleLength: 11.0,
      floors: 1,
      plotArea: 500,
      maxUtilizationPct: 25,
      rooms: [{ id: '1', name: 'Hall', area: 30, floor: 1 }]
    });
    assert(
      'Test 2: Oppdager overskridelse av oppgitt utnyttelsesgrad (176 m² > 125 m²)',
      calc2.utilizationExceeded === true && calc2.maxAllowedFootprint === 125.0,
      'Tillatt=' + calc2.maxAllowedFootprint + ' m², Faktisk=' + calc2.footprintArea + ' m²'
    );

    /* Test 3: Beskyttelse mot NaN og negative verdier i calculate() */
    const calcNaN = calculate({
      moduleCount: NaN,
      moduleWidth: -5,
      moduleLength: 'ugyldig',
      floors: 99,
      plotArea: -200,
      maxUtilizationPct: NaN,
      userRateLow: -1000,
      userRateHigh: NaN,
      rooms: [{ id: '1', name: 'Bad', area: -20, floor: 1 }]
    });
    assert(
      'Test 3: Forhindrer NaN og negative mål i areal- og budsjettberegning',
      Number.isFinite(calcNaN.footprintArea) &&
      calcNaN.footprintArea > 0 &&
      Number.isFinite(calcNaN.budgetLow) &&
      calcNaN.budgetLow >= 0,
      'Sikker fallback fotavtrykk=' + calcNaN.footprintArea + ' m²'
    );

    /* Test 4: Validering avviser korrupt JSON / negative mål */
    const invalidCheck = validateProject({
      projectName: '',
      plotArea: -400,
      maxUtilizationPct: 140,
      moduleCount: 0,
      moduleWidth: 1.2,
      moduleLength: 20,
      floors: 3,
      roofType: 'ukjent_tak',
      rooms: []
    });
    assert(
      'Test 4: validateProject() avviser ugyldige tall, negativ tomt og tomme rom',
      invalidCheck.valid === false && invalidCheck.errors.length >= 5,
      'Fanget ' + invalidCheck.errors.length + ' valideringsfeil'
    );

    /* Test 5: Validering godkjenner gyldig oppsett og renser struktur */
    const validCheck = validateProject(PRESET_CONCEPTS.skogsbrynet);
    assert(
      'Test 5: validateProject() godkjenner gyldig prosjektmal (Skogsbrynet)',
      validCheck.valid === true && validCheck.sanitized.moduleCount === 2,
      'Validert uten feil'
    );

    /* Test 6: Ekte 3D IFC-eksport med IfcSpace-romprogram og NS 3451 */
    if (typeof IfcEngine !== 'undefined' && IfcEngine.generateModularBuildingIFC) {
      const ifcOut = IfcEngine.generateModularBuildingIFC({
        schema: 'IFC2X3',
        projectName: state.projectName,
        moduleCount: state.moduleCount,
        moduleWidth: state.moduleWidth,
        moduleLength: state.moduleLength,
        floors: state.floors,
        roofType: state.roofType,
        cladding: state.cladding,
        deliveryLevel: state.deliveryLevel,
        rooms: state.rooms
      });
      const audit = IfcEngine.auditIFC(ifcOut.ifcContent);
      assert(
        'Test 6: IfcEngine genererer gyldig 3D IFC med IfcSpace-romprogram og NS 3451 (score >= 95)',
        audit.valid && audit.score >= 95 && audit.counts.proxies === 0 && audit.counts.spaces === state.rooms.length,
        'BIM-score=' + audit.score + '/100, IfcSpace=' + audit.counts.spaces
      );
    }

    const allPassed = results.every((r) => r.passed);

    /* Oppdater UI-logg */
    const listEl = document.getElementById('testResultsList');
    const badgeEl = document.getElementById('testSummaryBadge');
    if (listEl) {
      while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
      results.forEach((r) => {
        const li = document.createElement('li');
        li.style.padding = '0.35rem 0.5rem';
        li.style.backgroundColor = r.passed ? 'var(--status-ok-bg)' : 'var(--status-err-bg)';
        li.style.color = r.passed ? 'var(--status-ok-fg)' : 'var(--status-err-fg)';
        li.textContent = (r.passed ? '[PASS] ' : '[FAIL] ') + r.name + ' — ' + r.details;
        listEl.appendChild(li);
      });
    }
    if (badgeEl) {
      badgeEl.className = 'status-pill ' + (allPassed ? 'pill-ok' : 'pill-err');
      badgeEl.textContent = allPassed
        ? 'Alle ' + results.length + ' tester bestått'
        : 'Testfeil oppdaget';
    }

    return {
      passed: allPassed,
      total: results.length,
      results
    };
  }

  /* ------------------------------------------------------------------------
     12. KOBLE SAMMEN HENDELSER (INGEN DØDE KNAPPER)
     ------------------------------------------------------------------------ */
  function initEvents() {
    /* Hopp til Studio-knapper */
    const jumpToStudio = () => {
      const studioSec = document.getElementById('seksjon-studio');
      if (studioSec) studioSec.scrollIntoView({ behavior: 'smooth' });
      const inpName = document.getElementById('inpProjectName');
      if (inpName) inpName.focus({ preventScroll: true });
    };

    document.getElementById('btnJumpStudio')?.addEventListener('click', jumpToStudio);
    document.getElementById('btnHeroOpenStudio')?.addEventListener('click', jumpToStudio);

    /* Hero teknisk konstruksjonslag-velger */
    const heroBtns = document.querySelectorAll('.hero-layer-btn');
    heroBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        heroBtns.forEach((b) => b.classList.remove('btn-active'));
        btn.classList.add('btn-active');

        const layer = btn.getAttribute('data-layer');
        const lPrecut = document.getElementById('svgLayerPrecut');
        const lElem = document.getElementById('svgLayerElements');
        const lMod = document.getElementById('svgLayerModule');
        const lbl = document.getElementById('heroActiveLayerLabel');

        if (lPrecut && lElem && lMod) {
          lPrecut.style.opacity = (layer === 'all' || layer === 'precut') ? '1' : '0.15';
          lElem.style.opacity = (layer === 'all' || layer === 'element') ? '1' : '0.12';
          lMod.style.opacity = (layer === 'all' || layer === 'module') ? '1' : '0.12';
        }
        if (lbl) {
          const titles = {
            all: 'VISER: KOMPLETT SYSTEM',
            precut: 'VISER: KUN PRECUT BÆRERAMME',
            element: 'VISER: BYGNINGSELEMENTER (VEGGSKIVER)',
            module: 'VISER: ROMMODUL & LØFTEPUNKTER'
          };
          lbl.textContent = titles[layer] || 'VISER: KOMPLETT SYSTEM';
        }
      });
    });

    /* Velg leveransenivå fra seksjon 02 */
    document.querySelectorAll('.select-delivery-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const deliv = btn.getAttribute('data-delivery');
        if (deliv && ALLOWED_DELIVERIES.includes(deliv)) {
          state.deliveryLevel = deliv;
          studioUserTouched = true;
          syncInputsFromState();
          syncAllViews();
          jumpToStudio();
          showFeedback('Valgte leveransenivå: «' + deliv + '».', false);
        }
      });
    });

    /* Last inn en av de tre konseptløsningene */
    document.querySelectorAll('.concept-load-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-concept');
        if (key && PRESET_CONCEPTS[key]) {
          const copy = JSON.parse(JSON.stringify(PRESET_CONCEPTS[key]));
          Object.assign(state, copy);
          studioUserTouched = true;
          syncInputsFromState();
          syncAllViews();
          showFeedback('Lastet inn konseptløsning: «' + state.projectName + '».', false);
        }
      });
    });

    /* Vis/skjul konseptsammenligning */
    const compareDrawer = document.getElementById('conceptsComparisonDrawer');
    const btnToggleCompare = document.getElementById('btnToggleCompare');
    const toggleCompare = () => {
      if (!compareDrawer) return;
      const isHidden = compareDrawer.classList.toggle('hidden');
      if (btnToggleCompare) btnToggleCompare.setAttribute('aria-expanded', String(!isHidden));
    };
    btnToggleCompare?.addEventListener('click', toggleCompare);
    document.getElementById('btnCloseCompare')?.addEventListener('click', toggleCompare);

    /* Lukk meldingsbanner */
    document.getElementById('btnCloseFeedback')?.addEventListener('click', () => {
      document.getElementById('studioFeedbackBanner')?.classList.add('hidden');
    });

    /* Nullstill-bekreftelse */
    const resetPanel = document.getElementById('resetConfirmPanel');
    document.getElementById('btnOpenResetModal')?.addEventListener('click', () => {
      resetPanel?.classList.remove('hidden');
    });
    document.getElementById('btnConfirmResetCancel')?.addEventListener('click', () => {
      resetPanel?.classList.add('hidden');
    });
    document.getElementById('btnConfirmResetYes')?.addEventListener('click', () => {
      const fresh = JSON.parse(JSON.stringify(PRESET_CONCEPTS.grenstol));
      Object.assign(state, fresh, { rotationDeg: 42, explodePct: 0, addressMeta: null });
      resetPanel?.classList.add('hidden');
      studioUserTouched = true;
      syncInputsFromState();
      syncAllViews();
      showFeedback('Arbeidsflaten ble tilbakestilt til standardkonseptet.', false);
    });

    /* Skjemafelter i venstre kolonne */
    document.getElementById('inpProjectName')?.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      state.projectName = val || 'Uten prosjektnavn';
      studioUserTouched = true;
      pushToProjectStore({ silent: true });
    });

    document.getElementById('selDeliveryLevel')?.addEventListener('change', (e) => {
      if (ALLOWED_DELIVERIES.includes(e.target.value)) {
        state.deliveryLevel = e.target.value;
        studioUserTouched = true;
        syncAllViews();
      }
    });

    document.getElementById('inpPlotArea')?.addEventListener('change', (e) => {
      const v = toSafeNum(e.target.value, state.plotArea);
      if (v <= 0) {
        showFeedback('Tomteareal må være større enn 0 m². Korrigerte til gyldig verdi.', true);
      }
      state.plotArea = clamp(round1(v), 50, 50000);
      e.target.value = String(state.plotArea);
      studioUserTouched = true;
      syncAllViews();
    });

    document.getElementById('inpMaxUtil')?.addEventListener('change', (e) => {
      const v = toSafeNum(e.target.value, state.maxUtilizationPct);
      state.maxUtilizationPct = clamp(round1(v), 5, 100);
      e.target.value = String(state.maxUtilizationPct);
      studioUserTouched = true;
      syncAllViews();
    });

    document.getElementById('inpModuleCount')?.addEventListener('input', (e) => {
      state.moduleCount = clamp(Math.round(toSafeNum(e.target.value, 3)), 1, 8);
      studioUserTouched = true;
      syncAllViews();
    });

    document.getElementById('selFloors')?.addEventListener('change', (e) => {
      state.floors = Number(e.target.value) === 2 ? 2 : 1;
      studioUserTouched = true;
      syncAllViews();
    });

    document.getElementById('inpModuleWidth')?.addEventListener('input', (e) => {
      state.moduleWidth = clamp(round1(toSafeNum(e.target.value, 3.6)), 3.0, 4.5);
      studioUserTouched = true;
      syncAllViews();
    });

    document.getElementById('inpModuleLength')?.addEventListener('input', (e) => {
      state.moduleLength = clamp(round1(toSafeNum(e.target.value, 10.2)), 6.0, 12.6);
      studioUserTouched = true;
      syncAllViews();
    });

    document.getElementById('selRoofType')?.addEventListener('change', (e) => {
      if (ALLOWED_ROOFS.includes(e.target.value)) {
        state.roofType = e.target.value;
        studioUserTouched = true;
        syncAllViews();
      }
    });

    document.getElementById('selCladding')?.addEventListener('change', (e) => {
      if (ALLOWED_CLADDINGS.includes(e.target.value)) {
        state.cladding = e.target.value;
        studioUserTouched = true;
        syncAllViews();
      }
    });

    /* Legg til nytt rom */
    document.getElementById('btnAddRoom')?.addEventListener('click', () => {
      const nameInp = document.getElementById('inpNewRoomName');
      const areaInp = document.getElementById('inpNewRoomArea');
      const floorSel = document.getElementById('selNewRoomFloor');

      const rName = (nameInp?.value || '').trim() || 'Nytt rom ' + (state.rooms.length + 1);
      const rArea = clamp(round1(toSafeNum(areaInp?.value, 12)), 2, 200);
      const rFloor = state.floors === 2 && Number(floorSel?.value) === 2 ? 2 : 1;

      state.rooms.push({
        id: 'rm_' + Date.now(),
        name: rName.slice(0, 40),
        area: rArea,
        floor: rFloor
      });

      if (nameInp) nameInp.value = '';
      studioUserTouched = true;
      syncAllViews();
      showFeedback('La til rommet «' + rName + '» (' + rArea + ' m²).', false);
    });

    /* Brukerens kalkylesatser */
    const updateBudgetInputs = () => {
      const lowEl = document.getElementById('inpRateLow');
      const highEl = document.getElementById('inpRateHigh');
      const siteEl = document.getElementById('inpSiteFixedCost');

      let low = Math.max(0, Math.round(toSafeNum(lowEl?.value, state.userRateLow)));
      let high = Math.max(0, Math.round(toSafeNum(highEl?.value, state.userRateHigh)));
      const site = Math.max(0, Math.round(toSafeNum(siteEl?.value, state.userSiteCost)));

      if (high < low) {
        high = low;
        if (highEl) highEl.value = String(high);
      }

      state.userRateLow = low;
      state.userRateHigh = high;
      state.userSiteCost = site;
      studioUserTouched = true;
      syncAllViews();
    };

    document.getElementById('inpRateLow')?.addEventListener('change', updateBudgetInputs);
    document.getElementById('inpRateHigh')?.addEventListener('change', updateBudgetInputs);
    document.getElementById('inpSiteFixedCost')?.addEventListener('change', updateBudgetInputs);

    /* 3D Rotasjon og eksplodert visning */
    document.getElementById('inpRotation')?.addEventListener('input', (e) => {
      state.rotationDeg = clamp(Math.round(toSafeNum(e.target.value, 42)), 0, 360);
      document.getElementById('valRotation').textContent = state.rotationDeg + '°';
      renderIsometricCanvas(calculate(state));
    });

    document.getElementById('inpExplode')?.addEventListener('input', (e) => {
      state.explodePct = clamp(Math.round(toSafeNum(e.target.value, 0)), 0, 100);
      document.getElementById('valExplode').textContent = state.explodePct + ' %';
      renderIsometricCanvas(calculate(state));
    });

    document.querySelectorAll('.iso-angle-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.rotationDeg = clamp(Number(btn.getAttribute('data-angle')), 0, 360);
        syncInputsFromState();
        document.getElementById('valRotation').textContent = state.rotationDeg + '°';
        renderIsometricCanvas(calculate(state));
      });
    });

    document.getElementById('btnToggleExplodeQuick')?.addEventListener('click', () => {
      state.explodePct = state.explodePct > 10 ? 0 : 75;
      syncInputsFromState();
      document.getElementById('valExplode').textContent = state.explodePct + ' %';
      renderIsometricCanvas(calculate(state));
    });

    /* Dra direkte på 3D Canvas med mus eller touch for å rotere */
    const canvas = document.getElementById('isoCanvas');
    let isDragging = false;
    let lastX = 0;

    if (canvas) {
      canvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        lastX = e.clientX;
      });
      window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        state.rotationDeg = (state.rotationDeg + Math.round(dx * 0.6) + 360) % 360;
        syncInputsFromState();
        document.getElementById('valRotation').textContent = state.rotationDeg + '°';
        renderIsometricCanvas(calculate(state));
      });
      window.addEventListener('mouseup', () => {
        isDragging = false;
      });

      canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          isDragging = true;
          lastX = e.touches[0].clientX;
        }
      }, { passive: true });
      canvas.addEventListener('touchmove', (e) => {
        if (!isDragging || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - lastX;
        lastX = e.touches[0].clientX;
        state.rotationDeg = (state.rotationDeg + Math.round(dx * 0.6) + 360) % 360;
        syncInputsFromState();
        document.getElementById('valRotation').textContent = state.rotationDeg + '°';
        renderIsometricCanvas(calculate(state));
      }, { passive: true });
      canvas.addEventListener('touchend', () => {
        isDragging = false;
      });
    }

    window.addEventListener('resize', () => {
      renderIsometricCanvas(calculate(state));
    });

    /* Lagring, JSON eksport/import, brief og utskrift */
    document.getElementById('btnSaveLocal')?.addEventListener('click', saveCurrentProjectLocally);
    document.getElementById('btnExportJson')?.addEventListener('click', exportProjectJson);

    document.getElementById('inputImportJson')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const check = validateProject(parsed);
          if (!check.valid) {
            showFeedback('Ugyldig JSON-prosjektfil: ' + check.errors.join(' '), true);
            return;
          }
          Object.assign(state, check.sanitized);
          studioUserTouched = true;
          syncInputsFromState();
          syncAllViews();
          showFeedback('Importerte prosjektet «' + state.projectName + '» fra JSON.', false);
        } catch (err) {
          showFeedback('Kunne ikke lese JSON-filen. Kontroller filformatet.', true);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btnDownloadBrief')?.addEventListener('click', () => {
      const txt = generateProjectBriefText();
      const slug = state.projectName.toLowerCase().replace(/[^a-z0-9æøå]+/g, '-') || 'prosjektbrief';
      triggerDownload(slug + '-brief.txt', 'text/plain;charset=utf-8', txt);
      showFeedback('Lastet ned tekstlig prosjektbrief.', false);
    });

    document.getElementById('btnExportStudioIfc')?.addEventListener('click', () => {
      if (typeof IfcEngine === 'undefined') return;
      const res = IfcEngine.generateModularBuildingIFC({
        schema: 'IFC2X3',
        projectName: state.projectName,
        moduleCount: state.moduleCount,
        moduleWidth: state.moduleWidth,
        moduleLength: state.moduleLength,
        floors: state.floors,
        roofType: state.roofType,
        cladding: state.cladding,
        deliveryLevel: state.deliveryLevel,
        rooms: state.rooms
      });
      triggerDownload(res.fileName, 'application/x-step', res.ifcContent);
      showFeedback('Eksporterte 3D BIM-modell (' + res.fileName + ') med NS 3451 og ' + state.rooms.length + ' IfcSpace-rom.', false);
    });

    document.getElementById('btnExportStudioGltf')?.addEventListener('click', () => {
      if (typeof IfcEngine === 'undefined') return;
      const res = IfcEngine.exportGLTF({
        projectName: state.projectName,
        moduleCount: state.moduleCount,
        moduleWidth: state.moduleWidth,
        moduleLength: state.moduleLength,
        floors: state.floors,
        roofType: state.roofType
      });
      triggerDownload(res.fileName, 'model/gltf+json', res.gltfJson);
      showFeedback('Eksporterte lettvekts 3D glTF (' + res.fileName + ').', false);
    });

    document.getElementById('btnPrintReport')?.addEventListener('click', () => {
      window.print();
    });

    /* Prosjektveileder interaksjon */
    const sendQuestion = () => {
      const inp = document.getElementById('inpAdvisorQuery');
      const q = (inp?.value || '').trim();
      if (!q) return;
      updateAdvisorContext(q);
      if (inp) inp.value = '';
    };
    document.getElementById('btnSendAdvisor')?.addEventListener('click', sendQuestion);
    document.getElementById('inpAdvisorQuery')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendQuestion();
      }
    });

    document.querySelectorAll('.quick-ask-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-q');
        if (q) updateAdvisorContext(q);
      });
    });

    document.getElementById('btnTestServerAi')?.addEventListener('click', checkSameOriginArchitectEndpoint);
    document.getElementById('btnRunTestsNow')?.addEventListener('click', runTests);

    document.getElementById('btnPullProjectStore')?.addEventListener('click', () => {
      if (typeof ProjectStore === 'undefined') return;
      const loaded = ProjectStore.load({ hash: '' });
      if (applyFromProjectStore(loaded)) {
        syncInputsFromState();
        syncAllViews({ skipStorePush: true });
        showFeedback('Hentet prosjektdata fra ProjectStore («' + state.projectName + '»).', false);
      }
    });

    document.getElementById('btnPushProjectStore')?.addEventListener('click', () => {
      studioUserTouched = true;
      const saved = pushToProjectStore();
      if (saved) {
        showFeedback('Lagret «' + state.projectName + '» til ProjectStore for Tomteplanlegger, Jev og IFC-vask.', false);
      }
    });

    document.getElementById('btnCopyStudioShareUrl')?.addEventListener('click', async () => {
      if (typeof ProjectStore === 'undefined') return;
      studioUserTouched = true;
      const snap = pushToProjectStore();
      const base = location.href.split('#')[0].replace(/studio\.html$/i, 'index.html');
      const url = ProjectStore.encodeShareUrl(snap, base);
      try {
        await navigator.clipboard.writeText(url);
        showFeedback('Delbar tomtelenke kopiert til utklippstavlen.', false);
      } catch {
        showFeedback('Delbar tomtelenke klar i ProjectStore.', false);
      }
    });

    if (typeof ProjectStore !== 'undefined' && typeof ProjectStore.subscribe === 'function') {
      ProjectStore.subscribe((nextState, meta) => {
        refreshProjectStoreBar();
        if (meta && meta.source === 'storage' && nextState && nextState.userModified) {
          if (applyFromProjectStore(nextState)) {
            syncInputsFromState();
            syncAllViews({ skipStorePush: true });
            showFeedback('Synkroniserte oppdatering fra annet vindu («' + state.projectName + '»).', false);
          }
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     13. EKSPONER WINDOW.LINDALSTUDIO OG START APPLIKASJONEN
     ------------------------------------------------------------------------ */
  window.LindalStudio = {
    state: state,
    calculate: calculate,
    validateProject: validateProject,
    runTests: runTests,
    pullFromProjectStore: () => {
      if (typeof ProjectStore === 'undefined') return false;
      const loaded = ProjectStore.load({ hash: '' });
      const ok = applyFromProjectStore(loaded);
      if (ok) { syncInputsFromState(); syncAllViews({ skipStorePush: true }); }
      return ok;
    },
    pushToProjectStore: () => pushToProjectStore()
  };

  window.addEventListener('DOMContentLoaded', () => {
    let loadedFromHash = false;
    if (typeof ProjectStore !== 'undefined' && location.hash.includes('#p=')) {
      const shared = ProjectStore.decodeShareHash(location.hash);
      if (shared && shared.building) {
        applyFromProjectStore(shared);
        loadedFromHash = true;
      }
    }
    initEvents();
    syncInputsFromState();
    renderSavedProjectsList();
    syncAllViews({ skipStorePush: loadedFromHash });
    refreshProjectStoreBar();
    runTests();
  });
})();
