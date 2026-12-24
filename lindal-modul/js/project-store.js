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

  const DEFAULTS = {
    version: 2,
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
      d.building = {
        modCount: Math.round(safeNum(raw.building.modCount, 1, 12, d.building.modCount)),
        modLen: Math.round(safeNum(raw.building.modLen, 4, 16, d.building.modLen) * 10) / 10,
        modWidth: Math.round(safeNum(raw.building.modWidth, 2.4, 5, d.building.modWidth) * 10) / 10,
        floors: Math.round(safeNum(raw.building.floors, 1, 3, d.building.floors)),
        roof,
        level: ['modul', 'kledd', 'ukledd', 'precut'].includes(raw.building.level) ? raw.building.level : d.building.level,
        cladding: String(raw.building.cladding ?? d.building.cladding).slice(0, 60)
      };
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
      return sanitize(parsed, DEFAULTS);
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
    const merged = {
      ...cur,
      ...partial,
      address: partial?.address ? { ...cur.address, ...partial.address } : cur.address,
      building: partial?.building ? { ...cur.building, ...partial.building } : cur.building,
      placement: partial?.placement ? { ...cur.placement, ...partial.placement } : cur.placement,
      rooms: Array.isArray(partial?.rooms) ? partial.rooms : cur.rooms,
      updatedAt: new Date().toISOString()
    };
    const clean = sanitize(merged, cur);
    const st = getStorage(opts);
    if (st) {
      try { st.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch {}
    }
    if (typeof document !== 'undefined' && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('lindal-project-updated', { detail: clean }));
    }
    return clean;
  }

  return {
    STORAGE_KEY,
    DEFAULTS,
    load,
    save,
    encodeShareUrl,
    decodeShareHash
  };
});
