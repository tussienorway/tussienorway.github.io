/* ============================================================================
   Lindal Modul — Delt prosjekttilstand & Delbar tomtelenke (js/project-store.js)
   Synkroniserer adresse, Teig, Modul-oppsett, romprogram og reguleringsvalg
   mellom alle sider via localStorage og komprimert URL-hash (#p=...).
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ProjectStore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'lindal_project_v2';
  const HASH_PREFIX = '#p=';

  const CLADDING_KEY_TO_STUDIO = {
    furu: 'Stående malmfuru',
    mork: 'Brent treverk',
    rod: 'Grankledning i skoggrønn',
    eik: 'Ubehandlet kjerneved'
  };

  function normalizeCladdingKey(val) {
    const s = String(val || '').toLowerCase();
    if (s === 'mork' || s.includes('brent')) return 'mork';
    if (s === 'rod' || s.includes('falu') || s.includes('rød') || s.includes('skoggrønn') || s.includes('gran')) return 'rod';
    if (s === 'eik' || s.includes('kjerneved') || s.includes('lys')) return 'eik';
    return 'furu';
  }

  function normalizeCladdingStudio(val) {
    const s = String(val || '');
    if (Object.values(CLADDING_KEY_TO_STUDIO).includes(s)) return s;
    const low = s.toLowerCase();
    if (low === 'furu' || low.includes('malmfuru')) return CLADDING_KEY_TO_STUDIO.furu;
    if (low === 'mork' || low.includes('brent')) return CLADDING_KEY_TO_STUDIO.mork;
    if (low === 'rod' || low.includes('skoggrønn') || low.includes('gran') || low.includes('falu') || low.includes('rød')) return CLADDING_KEY_TO_STUDIO.rod;
    if (low === 'eik' || low.includes('kjerneved') || low.includes('lys')) return CLADDING_KEY_TO_STUDIO.eik;
    return CLADDING_KEY_TO_STUDIO.furu;
  }

  const ALLOWED_DELIVERIES = [
    'Prefabrikkerte boligmoduler',
    'Prefabrikkerte bygningselementer',
    'Precut konstruksjonspakke',
    'Kombinert arkitektur og modul'
  ];

  const LEVEL_TO_DELIVERY = {
    modul: 'Prefabrikkerte boligmoduler',
    kledd: 'Prefabrikkerte bygningselementer',
    ukledd: 'Prefabrikkerte bygningselementer',
    precut: 'Precut konstruksjonspakke'
  };

  const DELIVERY_TO_LEVEL = {
    'Prefabrikkerte boligmoduler': 'modul',
    'Prefabrikkerte bygningselementer': 'kledd',
    'Precut konstruksjonspakke': 'precut',
    'Kombinert arkitektur og modul': 'modul'
  };

  const DEFAULTS = {
    version: 2,
    projectName: '',
    deliveryLevel: 'Prefabrikkerte boligmoduler',
    address: {
      text: 'Vennevannsveien 5',
      sted: '4900 Tvedestrand',
      kommune: 'Tvedestrand',
      lat: 58.6128,
      lon: 8.901,
      gnrBnr: ''
    },
    plotAreaSqm: 820,
    scenario: 'tilbygg',
    profileId: 'smahus',
    existingByaSqm: 115,
    maxByaPct: 25,
    parkingSpaces: 2,
    maxGesims: 6.5,
    maxMone: 8.5,
    habitable: true,
    building: {
      modCount: 3,
      modLen: 10.2,
      modWidth: 3.9,
      floors: 2,
      roof: 'saltak',
      level: 'modul',
      cladding: 'Malmfuru'
    },
    placement: {
      cx: 0,
      cy: 0,
      facing: 180
    },
    rooms: [
      { id: 'r1', name: 'Allrom / Kjøkken', area: 42, floor: 1, windowAreaM2: 6.5 },
      { id: 'r2', name: 'Hovedsoverom', area: 16, floor: 2, windowAreaM2: 2.4 }
    ],
    userRateLow: 32000,
    userRateHigh: 44000,
    userSiteCost: 850000,
    sourcePage: '',
    userModified: false,
    ifcAudit: null,
    jevSummary: null,
    updatedAt: null
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function safeNum(val, min, max, fallback) {
    if (val === null || val === undefined || val === '' || typeof val === 'boolean') return fallback;
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function utf8ToBase64Url(str) {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(str, 'utf8').toString('base64')
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToUtf8(b64) {
    const pad = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(pad, 'base64').toString('utf8');
    }
    const bin = atob(pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function sanitize(raw, base) {
    const d = clone(base || DEFAULTS);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;

    if (typeof raw.projectName === 'string') {
      d.projectName = raw.projectName.trim().slice(0, 100);
    }
    if (typeof raw.deliveryLevel === 'string' && ALLOWED_DELIVERIES.includes(raw.deliveryLevel)) {
      d.deliveryLevel = raw.deliveryLevel;
    }

    if (raw.address && typeof raw.address === 'object') {
      d.address = {
        text: String(raw.address.text ?? d.address.text).slice(0, 140),
        sted: String(raw.address.sted ?? d.address.sted).slice(0, 80),
        kommune: String(raw.address.kommune ?? d.address.kommune).slice(0, 80),
        lat: safeNum(raw.address.lat, 57, 72, d.address.lat),
        lon: safeNum(raw.address.lon, 4, 32, d.address.lon),
        gnrBnr: String(raw.address.gnrBnr ?? d.address.gnrBnr).slice(0, 40)
      };
    }

    d.plotAreaSqm = Math.round(safeNum(raw.plotAreaSqm, 40, 200000, d.plotAreaSqm));
    d.scenario = raw.scenario === 'nybygg' ? 'nybygg' : (raw.scenario === 'tilbygg' ? 'tilbygg' : d.scenario);
    d.profileId = ['smahus', 'sentrum', 'kyst', 'pbl_uregulert'].includes(raw.profileId) ? raw.profileId : d.profileId;
    d.existingByaSqm = Math.round(safeNum(raw.existingByaSqm, 0, 50000, d.existingByaSqm));
    d.maxByaPct = safeNum(raw.maxByaPct, 5, 100, d.maxByaPct);
    d.parkingSpaces = Math.round(safeNum(raw.parkingSpaces, 0, 8, d.parkingSpaces));
    d.maxGesims = safeNum(raw.maxGesims, 2.5, 15, d.maxGesims);
    d.maxMone = Math.max(d.maxGesims, safeNum(raw.maxMone, 2.8, 18, d.maxMone));
    d.habitable = typeof raw.habitable === 'boolean' ? raw.habitable : d.habitable;

    if (raw.building && typeof raw.building === 'object') {
      const roofRaw = String(raw.building.roof ?? d.building.roof).toLowerCase();
      const roof = roofRaw.startsWith('pult') ? 'pult' : (roofRaw === 'flatt' ? 'flatt' : 'saltak');
      const level = ['modul', 'kledd', 'ukledd', 'precut'].includes(raw.building.level) ? raw.building.level : d.building.level;
      d.building = {
        modCount: Math.round(safeNum(raw.building.modCount, 1, 12, d.building.modCount)),
        modLen: Math.round(safeNum(raw.building.modLen, 4, 16, d.building.modLen) * 10) / 10,
        modWidth: Math.round(safeNum(raw.building.modWidth, 2.4, 5, d.building.modWidth) * 10) / 10,
        floors: Math.round(safeNum(raw.building.floors, 1, 3, d.building.floors)),
        roof,
        level,
        cladding: String(raw.building.cladding ?? d.building.cladding).slice(0, 60)
      };
      if (typeof raw.deliveryLevel !== 'string' && raw.building.level && LEVEL_TO_DELIVERY[level]) {
        d.deliveryLevel = LEVEL_TO_DELIVERY[level];
      }
    }
    if (typeof raw.cladding === 'string' && raw.cladding.trim() && (!raw.building || raw.building.cladding === undefined)) {
      d.building.cladding = String(raw.cladding).trim().slice(0, 60);
    }
    if (typeof raw.deliveryLevel === 'string' && ALLOWED_DELIVERIES.includes(raw.deliveryLevel) && (!raw.building || raw.building.level === undefined)) {
      d.building.level = DELIVERY_TO_LEVEL[raw.deliveryLevel] || d.building.level;
    }

    if (raw.placement && typeof raw.placement === 'object') {
      d.placement = {
        cx: Math.round(safeNum(raw.placement.cx, -5000, 5000, d.placement.cx) * 100) / 100,
        cy: Math.round(safeNum(raw.placement.cy, -5000, 5000, d.placement.cy) * 100) / 100,
        facing: Math.round(safeNum(raw.placement.facing, 0, 359, d.placement.facing))
      };
    }

    if (Array.isArray(raw.rooms) && raw.rooms.length > 0) {
      d.rooms = raw.rooms.slice(0, 30).map((r, i) => ({
        id: String(r?.id || `rm_${i}`).slice(0, 32),
        name: String(r?.name || `Rom ${i + 1}`).trim().slice(0, 50),
        area: Math.round(safeNum(r?.area, 1, 400, 12) * 10) / 10,
        floor: Number(r?.floor) === 2 ? 2 : 1,
        windowAreaM2: Math.round(safeNum(r?.windowAreaM2, 0, 100, 2.0) * 10) / 10
      }));
    }

    d.userRateLow = Math.round(safeNum(raw.userRateLow, 0, 250000, d.userRateLow));
    d.userRateHigh = Math.max(d.userRateLow, Math.round(safeNum(raw.userRateHigh, 0, 250000, d.userRateHigh)));
    d.userSiteCost = Math.round(safeNum(raw.userSiteCost, 0, 50000000, d.userSiteCost));
    d.sourcePage = ['index', 'studio', 'jev', 'ifc', ''].includes(raw.sourcePage) ? raw.sourcePage : d.sourcePage;
    d.userModified = typeof raw.userModified === 'boolean' ? raw.userModified : d.userModified;

    if (raw.ifcAudit && typeof raw.ifcAudit === 'object' && !Array.isArray(raw.ifcAudit)) {
      d.ifcAudit = {
        score: Math.round(safeNum(raw.ifcAudit.score, 0, 100, 0)),
        schema: raw.ifcAudit.schema === 'IFC4' ? 'IFC4' : 'IFC2X3',
        fileName: String(raw.ifcAudit.fileName || '').slice(0, 120),
        proxies: Math.round(safeNum(raw.ifcAudit.proxies, 0, 9999, 0)),
        walls: Math.round(safeNum(raw.ifcAudit.walls, 0, 9999, 0)),
        updatedAt: String(raw.ifcAudit.updatedAt || '').slice(0, 40)
      };
    }

    if (raw.jevSummary && typeof raw.jevSummary === 'object' && !Array.isArray(raw.jevSummary)) {
      d.jevSummary = {
        mode: raw.jevSummary.mode === 'nybygg' ? 'nybygg' : 'tilbygg',
        bya: Math.round(safeNum(raw.jevSummary.bya, 5, 1000, 35)),
        floors: Math.round(safeNum(raw.jevSummary.floors, 1, 3, 1)),
        gesims: Math.round(safeNum(raw.jevSummary.gesims, 2, 15, 3.2) * 10) / 10,
        mone: Math.round(safeNum(raw.jevSummary.mone, 2, 18, 4.4) * 10) / 10,
        dist: Math.round(safeNum(raw.jevSummary.dist, 0.5, 50, 4.5) * 10) / 10,
        roof: String(raw.jevSummary.roof || 'saltak').slice(0, 20),
        habitable: typeof raw.jevSummary.habitable === 'boolean' ? raw.jevSummary.habitable : true,
        confidence: Math.round(safeNum(raw.jevSummary.confidence, 0, 1, 0.91) * 100) / 100,
        dispRisk: Math.round(safeNum(raw.jevSummary.dispRisk, 0, 100, 8)),
        permit: String(raw.jevSummary.permit || '').slice(0, 60),
        delivery: String(raw.jevSummary.delivery || '').slice(0, 60)
      };
    }

    d.updatedAt = raw.updatedAt || new Date().toISOString();
    return d;
  }

  function getStorage(opts) {
    if (opts && opts.storage) return opts.storage;
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
  }

  function decodeShareHash(hashStr) {
    try {
      const h = String(hashStr || '').trim();
      const idx = h.indexOf(HASH_PREFIX);
      if (idx === -1) return null;
      const encoded = h.slice(idx + HASH_PREFIX.length).split('&')[0];
      if (!encoded || encoded.length > 16000) return null;
      const json = base64UrlToUtf8(encoded);
      const parsed = JSON.parse(json);
      const clean = sanitize(parsed, DEFAULTS);
      clean.userModified = true;
      return clean;
    } catch {
      return null;
    }
  }

  function encodeShareUrl(state, baseUrl) {
    const clean = sanitize(state, DEFAULTS);
    const payload = utf8ToBase64Url(JSON.stringify(clean));
    const base = String(baseUrl || (typeof location !== 'undefined' ? location.href.split('#')[0] : 'index.html')).split('#')[0];
    return `${base}${HASH_PREFIX}${payload}`;
  }

  function hasSaved(opts = {}) {
    const st = getStorage(opts);
    if (!st) return { exists: false, userModified: false, data: null };
    try {
      const raw = st.getItem(STORAGE_KEY);
      if (!raw) return { exists: false, userModified: false, data: null };
      const parsed = JSON.parse(raw);
      const clean = sanitize(parsed, DEFAULTS);
      return { exists: true, userModified: Boolean(clean.userModified), data: clean };
    } catch {
      return { exists: false, userModified: false, data: null };
    }
  }

  function load(opts = {}) {
    const hashVal = opts.hash !== undefined ? opts.hash : (typeof location !== 'undefined' ? location.hash : '');
    const fromHash = decodeShareHash(hashVal);
    if (fromHash) {
      const st = getStorage(opts);
      if (st) {
        try { st.setItem(STORAGE_KEY, JSON.stringify(fromHash)); } catch {}
      }
      return fromHash;
    }
    const st = getStorage(opts);
    if (st) {
      try {
        const raw = st.getItem(STORAGE_KEY);
        if (raw) return sanitize(JSON.parse(raw), DEFAULTS);
      } catch {}
    }
    return clone(DEFAULTS);
  }

  function save(partial, opts = {}) {
    const cur = load({ storage: getStorage(opts), hash: '' });
    const nextUserModified = opts.userModified !== undefined
      ? (opts.userModified ? true : Boolean(cur.userModified && !opts.resetUserModified))
      : true;
    const nextBuilding = partial?.building ? { ...cur.building, ...partial.building } : { ...cur.building };
    if (typeof partial?.cladding === 'string' && partial.cladding.trim() && (!partial?.building || partial.building.cladding === undefined)) {
      nextBuilding.cladding = partial.cladding;
    }
    let nextDeliveryLevel = partial?.deliveryLevel !== undefined ? partial.deliveryLevel : cur.deliveryLevel;
    if (typeof partial?.deliveryLevel === 'string' && ALLOWED_DELIVERIES.includes(partial.deliveryLevel) && (!partial?.building || partial.building.level === undefined)) {
      nextBuilding.level = DELIVERY_TO_LEVEL[partial.deliveryLevel] || nextBuilding.level;
    } else if (partial?.building?.level && partial?.deliveryLevel === undefined && LEVEL_TO_DELIVERY[partial.building.level]) {
      nextDeliveryLevel = LEVEL_TO_DELIVERY[partial.building.level];
    }
    const merged = {
      ...cur,
      ...partial,
      deliveryLevel: nextDeliveryLevel,
      address: partial?.address ? { ...cur.address, ...partial.address } : cur.address,
      building: nextBuilding,
      placement: partial?.placement ? { ...cur.placement, ...partial.placement } : cur.placement,
      rooms: Array.isArray(partial?.rooms) ? partial.rooms : cur.rooms,
      sourcePage: opts.sourcePage || partial?.sourcePage || cur.sourcePage,
      userModified: nextUserModified,
      updatedAt: new Date().toISOString()
    };
    const clean = sanitize(merged, cur);
    const st = getStorage(opts);
    if (st) {
      try { st.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch {}
    }
    if (typeof document !== 'undefined' && typeof CustomEvent === 'function' && !opts.silent) {
      document.dispatchEvent(new CustomEvent('lindal-project-updated', { detail: { state: clean, sourcePage: clean.sourcePage } }));
    }
    return clean;
  }

  function clear(opts = {}) {
    const st = getStorage(opts);
    if (st) {
      try { st.removeItem(STORAGE_KEY); } catch {}
    }
  }

  function subscribe(callback) {
    if (typeof callback !== 'function') return () => {};
    const onCustom = (ev) => {
      const detail = ev?.detail;
      const state = detail?.state || detail || load({ hash: '' });
      callback(state, { source: 'event', sourcePage: detail?.sourcePage || state?.sourcePage || '' });
    };
    const onStorage = (ev) => {
      if (ev && ev.key && ev.key !== STORAGE_KEY) return;
      callback(load({ hash: '' }), { source: 'storage', sourcePage: '' });
    };
    if (typeof document !== 'undefined') document.addEventListener('lindal-project-updated', onCustom);
    if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
    return () => {
      if (typeof document !== 'undefined') document.removeEventListener('lindal-project-updated', onCustom);
      if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
    };
  }

  function formatSummary(state) {
    const s = sanitize(state, DEFAULTS);
    const title = s.projectName || (s.address?.text ? `${s.address.text}${s.address.kommune ? ', ' + s.address.kommune : ''}` : 'Aktivt prosjekt');
    const b = s.building;
    const bya = Math.round(b.modCount * b.modWidth * b.modLen);
    return `${title} · ${s.plotAreaSqm} m² tomt · ${b.modCount} mod × ${b.floors} etg (${bya} m² BYA, ${b.roof})`;
  }

  return {
    STORAGE_KEY,
    DEFAULTS,
    LEVEL_TO_DELIVERY,
    DELIVERY_TO_LEVEL,
    normalizeCladdingKey,
    normalizeCladdingStudio,
    hasSaved,
    load,
    save,
    clear,
    subscribe,
    formatSummary,
    encodeShareUrl,
    decodeShareHash
  };
});
