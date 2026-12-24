/* Åpne datakilder: Kartverket/Geonorge + OpenStreetMap
   Integrerte åpne Geonorge API-endepunkter:
   - https://ws.geonorge.no/adresser/v1/sok (adressesøk og koordinater)
   - https://ws.geonorge.no/eiendom/v1/punkt/omrader (matrikkelteig og eiendomsgrenser)
   - https://ws.geonorge.no/hoydedata/v1/punkt (Kartverket DTM1 terrenghøydeprofil)
*/
const Data = (() => {
  const GN = 'https://ws.geonorge.no';
  const WF = 'https://wfs.geonorge.no';

  async function json(url, opts) {
    const r = await fetch(url, opts);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.json();
  }

  /* Kartverkets adressesøk er fuzzy: en adresse som ikke finnes gir
     nærmeste treff, ikke tomt svar. Uten denne sjekken analyserer vi
     feil tomt og presenterer tallene som om de gjaldt det du skrev. */
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function exactMatch(query, addrText) {
    // Bare adressedelen: «Storgata 11, Oslo» skal ikke bli «nesten treff»
    // fordi kommunenavnet ikke står i adresseteksten.
    const q = norm(String(query || '').split(',')[0]), t = norm(addrText);
    if (!q || !t) return false;
    // Husnummer må være med: filtrerte vi bort 1-sifrede tall, ble «Vevenveien 5»
    // ansett som treff på «Vevenveien 42A». Ord på én bokstav hoppes over, tall aldri.
    const tokens = q.split(' ').filter(w => (/^\d+[a-z]?$/.test(w) ? true : (w.length >= 2 && !/^(i|på|ved|veien|vegen)$/.test(w))));
    if (!tokens.length) return false;
    return tokens.every(w => new RegExp(`(^|[^a-z0-9æøå])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9æøå])`).test(t));
  }

  async function searchAddress(q) {
    if (!q || q.length < 3) return [];
    const gnr = q.match(/^\s*(\d+)\s*\/\s*(\d+)\s*(.*)$/);
    let url;
    if (gnr) {
      url = `${GN}/adresser/v1/sok?gardsnummer=${gnr[1]}&bruksnummer=${gnr[2]}${gnr[3] ? '&kommunenavn=' + encodeURIComponent(gnr[3].trim()) : ''}&treffPerSide=8`;
    } else {
      // Uten fuzzy først: «Vennevannsveien 5» gir 81 fuzzy-treff der det riktige
      // huset ikke er blant de åtte første — da analyserte siden naboens tomt.
      url = `${GN}/adresser/v1/sok?sok=${encodeURIComponent(q)}&fuzzy=false&treffPerSide=8`;
    }
    let j = await json(url);
    if (!gnr && (!j.adresser || !j.adresser.length)) {
      // Først ved null treff prøver vi skrivefeil-varianten
      j = await json(`${GN}/adresser/v1/sok?sok=${encodeURIComponent(q)}&fuzzy=true&treffPerSide=8`);
    }
    return (j.adresser || []).map(a => ({
      text: a.adressetekst, sted: `${a.postnummer} ${a.poststed}`, kommune: a.kommunenavn, knr: a.kommunenummer,
      gnr: a.gardsnummer, bnr: a.bruksnummer, lat: a.representasjonspunkt.lat, lon: a.representasjonspunkt.lon,
      adressenavn: a.adressenavn, nummer: a.nummer,
      exact: exactMatch(q, `${a.adressetekst || ''} ${a.adressenavn || ''}`)
    }));
  }

  async function reverse(lat, lon) {
    try {
      const j = await json(`${GN}/adresser/v1/punktsok?lat=${lat}&lon=${lon}&radius=60&treffPerSide=1`);
      const a = j.adresser && j.adresser[0];
      return a ? { text: a.adressetekst, sted: `${a.postnummer} ${a.poststed}`, kommune: a.kommunenavn } : null;
    } catch { return null; }
  }

  /* eiendomsteig som dekker punktet */
  async function parcel(lat, lon) {
    const j = await json(`${GN}/eiendom/v1/punkt/omrader?nord=${lat}&ost=${lon}&koordsys=4258&radius=1&utkoordsys=4258`);
    const feats = (j.features || []).filter(f => f.geometry);
    if (!feats.length) return null;
    feats.sort((a, b) => (a.properties.meterFraPunkt || 0) - (b.properties.meterFraPunkt || 0));
    const f = feats[0];
    let ring;
    if (f.geometry.type === 'Polygon') ring = f.geometry.coordinates[0];
    else if (f.geometry.type === 'MultiPolygon') ring = f.geometry.coordinates.sort((a, b) => b[0].length - a[0].length)[0][0];
    else return null;
    return { ring: ring.map(([x, y]) => [y, x]), props: f.properties };
  }

  /* terrenghøyder for liste [lat,lon] (batch á 50) */
  async function heights(points) {
    const out = [];
    for (let i = 0; i < points.length; i += 50) {
      const chunk = points.slice(i, i + 50);
      const p = '[' + chunk.map(([la, lo]) => `[${lo.toFixed(7)},${la.toFixed(7)}]`).join(',') + ']';
      const j = await json(`${GN}/hoydedata/v1/punkt?koordsys=4258&punkter=${encodeURIComponent(p)}&geojson=false`);
      for (const pt of j.punkter) out.push(pt.z);
    }
    return out;
  }

  /* nabobygg + veier fra OpenStreetMap */
  async function surroundings(lat, lon, radius = 140) {
    const q = `[out:json][timeout:10];(way["building"](around:${radius},${lat},${lon});way["highway"]["highway"!~"footway|path|steps|cycleway|track"](around:${radius},${lat},${lon}););out geom;`;
    const endpoints = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
    for (const ep of endpoints) {
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 3500);
        const j = await json(ep, {
          method: 'POST',
          body: 'data=' + encodeURIComponent(q),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          signal: controller.signal
        });
        clearTimeout(tid);
        const buildings = [], roads = [];
        for (const el of j.elements || []) {
          if (!el.geometry) continue;
          const ll = el.geometry.map(g => [g.lat, g.lon]);
          const t = el.tags || {};
          if (t.building) {
            let h = parseFloat(t.height);
            if (!h) {
              const lv = parseFloat(t['building:levels']);
              if (lv) h = lv * 3 + 1.5;
              else if (/garage|shed|carport|hut|roof|garages/.test(t.building)) h = 3;
              else if (/apartments|commercial|industrial|school|church/.test(t.building)) h = 11;
              else h = 7;
            }
            buildings.push({ ll, h, type: t.building });
          } else if (t.highway) roads.push({ ll, type: t.highway, name: t.name });
        }
        return { buildings, roads, ok: true };
      } catch (e) { /* Prøv neste Overpass-speil stille */ }
    }
    console.info('OSM Overpass utilgjengelig — bruker Kartverket Matrikkelen-bygg.');
    return { buildings: [], roads: [], ok: false };
  }

  /* Bygningspunkter fra Matrikkelen (åpen WFS, ingen avtale).
     Inneholder posisjon, bygningstype-kode, status og minneflagg — men
     verken areal, etasjer eller byggeår. Ett bygg kan ha flere bruksenheter,
     så vi dedupliserer på bygningsnummer. */
  async function buildings(lat, lon, radiusM = 200) {
    const dLat = radiusM / 111320;
    const dLon = radiusM / (111320 * Math.cos(lat * Math.PI / 180));
    const bbox = `${lat - dLat},${lon - dLon},${lat + dLat},${lon + dLon},urn:ogc:def:crs:EPSG::4258`;
    const url = `${WF}/skwms1/wfs.matrikkelen-bygningspunkt?service=WFS&version=2.0.0&request=GetFeature`
      + `&typeNames=app:Bygning&count=400&srsName=urn:ogc:def:crs:EPSG::4258&bbox=${encodeURIComponent(bbox)}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} bygningspunkt`);
    const xml = await r.text();
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const nodes = Array.prototype.filter.call(doc.getElementsByTagName('*'), el => el.localName === 'Bygning');
    const seen = {}, out = [];
    for (const el of nodes) {
      const f = name => {
        const c = Array.prototype.filter.call(el.children, x => x.localName === name)[0];
        return c ? c.textContent.trim() : '';
      };
      const nr = f('bygningsnummer');
      if (!nr || seen[nr]) continue;
      const pos = el.getElementsByTagName('*');
      let p = null;
      for (const x of pos) if (x.localName === 'pos') { p = x.textContent.trim(); break; }
      if (!p) continue;
      const [plat, plon] = p.split(/\s+/).map(Number);
      if (!isFinite(plat) || !isFinite(plon)) continue;
      seen[nr] = 1;
      out.push({
        nr, lat: plat, lon: plon,
        type: f('bygningstype'), status: f('bygningsstatus'),
        kommune: f('kommunenavn'),
        kulturminne: f('harKulturminne') === 'true',
        sefrak: f('harSefrakminne') === 'true',
        verifisert: f('stedfestingVerifisert') === 'true'
      });
    }
    return out;
  }

  /* Naboteiger: samme åpne eiendoms-API, større radius. Kun hovedteiger
     (gnr/bnr), ikke bruksenheter — de ville fylt kartet med støy. */
  async function neighbours(lat, lon, radius = 250, knr = null, max = 45) {
    const j = await json(`${GN}/eiendom/v1/punkt/omrader?nord=${lat}&ost=${lon}&koordsys=4258&radius=${radius}&utkoordsys=4258&maksTreff=200`);
    const out = [];
    const seen = {};
    for (const f of (j.features || [])) {
      const p = f.properties || {};
      const txt = p.matrikkelnummertekst || '';
      if (!p['hovedområde'] || !f.geometry || txt.split('/').length !== 2) continue;
      // Tett byggesone kan gi hundrevis av teiger på 250 m. Uten kommune- og
      // antallsfilter blir laget et tooltip-teppe, og naboer i feil kommune
      // (600/180 i en liste med gnr 31) ser ut som en feil i dataene.
      if (knr && String(p.kommunenummer) !== String(knr)) continue;
      if (seen[txt]) continue;
      let ring;
      if (f.geometry.type === 'Polygon') ring = f.geometry.coordinates[0];
      else if (f.geometry.type === 'MultiPolygon') ring = f.geometry.coordinates.sort((a, b) => b[0].length - a[0].length)[0][0];
      else continue;
      seen[txt] = 1;
      out.push({ ring: ring.map(([x, y]) => [y, x]), tekst: txt, meter: p.meterFraPunkt || 0 });
    }
    out.sort((a, b) => a.meter - b.meter);
    return max ? out.slice(0, max) : out;
  }

  /* ---------- Norske faresoner, radon, støy og regulerings-WMS ---------- */
  const WMS_LAYERS = {
    dibkPlan: {
      url: 'https://nap.ft.dibk.no/services/wms/reguleringsplaner/',
      layers: 'reguleringsplaner'
    },
    raKultur: {
      url: 'https://kart.ra.no/wms/kulturmiljoer',
      layers: 'Kulturmiljoer'
    }
  };

  async function fetchJsonTimed(url, timeoutMs = 4500) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const r = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!r.ok) throw new Error(`${r.status}`);
      return await r.json();
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  async function hazards(lat, lon) {
    const d = 0.0015;
    const bbox = `${(lon - d).toFixed(6)},${(lat - d).toFixed(6)},${(lon + d).toFixed(6)},${(lat + d).toFixed(6)}`;
    const idParams = `geometry=${lon},${lat}&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=5&mapExtent=${bbox}&imageDisplay=400,400,96&returnGeometry=false&f=json`;

    const [kvikkRes, flomRes, skredRes, radonRes, stoyRes] = await Promise.allSettled([
      fetchJsonTimed(`https://kart.nve.no/enterprise/rest/services/KvikkleireskredAktsomhet/MapServer/identify?${idParams}`),
      fetchJsonTimed(`https://kart.nve.no/enterprise/rest/services/Flomsoner2/MapServer/identify?${idParams}`),
      fetchJsonTimed(`https://kart.nve.no/enterprise/rest/services/Skredfaresoner/MapServer/identify?${idParams}`),
      fetchJsonTimed(`https://geo.ngu.no/api/features/radonaktsomhet/collections/radonaktsomhet/items?bbox=${bbox}&limit=3&f=json`),
      fetchJsonTimed(`https://kart3.miljodirektoratet.no/arcgis/rest/services/stoy/stoykart_strategisk_veg/MapServer/identify?geometry=${lon},${lat}&geometryType=esriGeometryPoint&sr=4326&layers=all:7&tolerance=5&mapExtent=${bbox}&imageDisplay=400,400,96&returnGeometry=false&f=json`)
    ]);

    let quickClay = { status: 'unavailable', hit: false, detail: 'NVE svarte ikke', label: 'NVE svarte ikke' };
    if (kvikkRes.status === 'fulfilled') {
      const results = kvikkRes.value?.results || [];
      const zoneHits = results.filter(r => !/dekning/i.test(r.layerName || '') || /funn/i.test(r.attributes?.dekning || ''));
      const hit = results.some(r => !/dekning/i.test(r.layerName || ''));
      const hasCoverage = results.some(r => /dekning/i.test(r.layerName || ''));
      const detail = hit
        ? `Treff i NVE kvikkleire-/aktsomhetssone (${zoneHits.map(z => z.attributes?.faregrad || z.layerName).filter(Boolean).join(', ')})`
        : (hasCoverage ? 'Kartlagt område — ingen kvikkleiresone på punktet' : 'Ingen registrert kvikkleirefare');
      quickClay = { status: 'ok', hit, detail, label: detail };
    }

    let flood = { status: 'unavailable', hit: false, detail: 'NVE Flom svarte ikke', label: 'NVE Flom svarte ikke' };
    if (flomRes.status === 'fulfilled') {
      const results = flomRes.value?.results || [];
      const hit = results.length > 0;
      const detail = hit
        ? `Treff i NVE flomsone (${results[0].layerName || 'flom'})`
        : 'Utenfor kartlagt flomsone (NVE)';
      flood = { status: 'ok', hit, detail, label: detail };
    }

    let landslide = { status: 'unavailable', hit: false, detail: 'NVE Skred svarte ikke', label: 'NVE Skred svarte ikke' };
    if (skredRes.status === 'fulfilled') {
      const results = skredRes.value?.results || [];
      const hit = results.length > 0;
      const detail = hit
        ? `Treff i NVE skredfaresone (${results[0].layerName || 'skred'})`
        : 'Utenfor kartlagt skredfaresone (NVE)';
      landslide = { status: 'ok', hit, detail, label: detail };
    }

    let radon = { status: 'unavailable', level: 'ukjent', isHigh: false, detail: 'NGU svarte ikke', label: 'NGU svarte ikke' };
    if (radonRes.status === 'fulfilled') {
      const feats = radonRes.value?.features || [];
      const grad = feats[0]?.properties?.radonAktsomhetGrad || 'ukjent';
      const level = String(grad).toLowerCase();
      const detail = feats.length ? `NGU Radonaktsomhet: ${grad}` : 'Ingen registrert radon-klasse i punktet';
      radon = { status: 'ok', level, isHigh: /hoy|høy|saerlig|særlig/.test(level), detail, label: detail };
    }

    let noise = { status: 'unavailable', hit: false, zone: 'ukjent', dbRange: '', detail: 'Miljødirektoratet svarte ikke', label: 'Miljødirektoratet svarte ikke' };
    if (stoyRes.status === 'fulfilled') {
      const results = stoyRes.value?.results || [];
      const cat = results[0]?.attributes?.category || '';
      const m = String(cat).match(/Lden(\d{2})(\d{2})?/i);
      if (m) {
        const low = Number(m[1]);
        const hi = m[2] ? Number(m[2]) : low + 5;
        const zone = low >= 65 ? 'rød' : 'gul';
        const detail = `T-1442 ${zone} veitrafikk-støysone (${low}–${hi} dB Lden)`;
        noise = { status: 'ok', hit: true, zone, dbRange: `${low}–${hi} dB Lden`, detail, label: detail };
      } else {
        const detail = 'Utenfor kartlagt vegstøysone (> 55 dB)';
        noise = { status: 'ok', hit: false, zone: 'grønn', dbRange: '< 55 dB', detail, label: detail };
      }
    }

    return { quickClay, flood, landslide, radon, noise };
  }

  return { searchAddress, reverse, parcel, neighbours, buildings, heights, surroundings, hazards, WMS_LAYERS };
})();
