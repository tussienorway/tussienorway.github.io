/* ============================================================================
   Lindal Modul — Situasjonsplan DXF & GeoJSON Eksport (js/dxf-export.js)
   Genererer ren ASCII DXF (AutoCAD / Archicad / Revit) i lokale meter
   samt GeoJSON i EPSG:4326 for Teig, Frisone, bygg, veg og DTM1-koter.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DxfExport = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function asciiSafe(str) {
    return String(str ?? '')
      .replace(/æ/g, 'ae').replace(/Æ/g, 'AE')
      .replace(/ø/g, 'o').replace(/Ø/g, 'O')
      .replace(/å/g, 'aa').replace(/Å/g, 'AA')
      .replace(/[^\x20-\x7E]/g, ' ')
      .trim();
  }

  function fmt(n, d = 3) {
    const v = Number(n);
    return Number.isFinite(v) ? v.toFixed(d) : '0.000';
  }

  function lwPolyline(layer, pts, closed = true) {
    if (!Array.isArray(pts) || pts.length < 2) return [];
    const lines = [
      '0', 'LWPOLYLINE',
      '8', layer,
      '90', String(pts.length),
      '70', closed ? '1' : '0'
    ];
    for (const p of pts) {
      lines.push('10', fmt(p[0]), '20', fmt(p[1]));
    }
    return lines;
  }

  function dxfPoint(layer, x, y, z = 0) {
    return ['0', 'POINT', '8', layer, '10', fmt(x), '20', fmt(y), '30', fmt(z)];
  }

  function dxfText(layer, x, y, text, height = 0.8) {
    return ['0', 'TEXT', '8', layer, '10', fmt(x), '20', fmt(y), '30', '0.0', '40', fmt(height, 2), '1', asciiSafe(text)];
  }

  function generateDXF(input = {}) {
    const layers = [
      ['TEIG_GRENSE', 5],       // Blå
      ['BYGGEGRENSE_4M', 4],    // Cyan
      ['EKSISTERENDE_BYGG', 8], // Grå
      ['VEG', 2],               // Gul
      ['TERRENG_DTM1', 3],      // Grønn
      ['NYTT_TILTAK', 1],       // Rød
      ['TEKST', 7]              // Hvit/Svart
    ];

    const out = [
      '0', 'SECTION',
      '2', 'HEADER',
      '9', '$INSUNITS', '70', '6', // Meter
      '0', 'ENDSEC',
      '0', 'SECTION',
      '2', 'TABLES',
      '0', 'TABLE',
      '2', 'LAYER',
      '70', String(layers.length)
    ];

    for (const [name, color] of layers) {
      out.push('0', 'LAYER', '2', name, '70', '0', '62', String(color), '6', 'CONTINUOUS');
    }

    out.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');

    if (Array.isArray(input.teig) && input.teig.length >= 3) {
      out.push(...lwPolyline('TEIG_GRENSE', input.teig, true));
    }
    if (Array.isArray(input.setback) && input.setback.length >= 3) {
      out.push(...lwPolyline('BYGGEGRENSE_4M', input.setback, true));
    }
    if (Array.isArray(input.house) && input.house.length >= 3) {
      out.push(...lwPolyline('NYTT_TILTAK', input.house, true));
    }
    for (const b of (input.existingBuildings || [])) {
      if (Array.isArray(b) && b.length >= 3) {
        out.push(...lwPolyline('EKSISTERENDE_BYGG', b, true));
      }
    }
    for (const r of (input.roads || [])) {
      if (Array.isArray(r) && r.length >= 2) {
        out.push(...lwPolyline('VEG', r, false));
      }
    }
    for (const tp of (input.terrainPoints || [])) {
      if (Array.isArray(tp) && tp.length >= 3 && Number.isFinite(tp[2])) {
        out.push(...dxfPoint('TERRENG_DTM1', tp[0], tp[1], tp[2]));
        out.push(...dxfText('TERRENG_DTM1', tp[0] + 0.3, tp[1] + 0.3, `${tp[2].toFixed(1)}m`, 0.45));
      }
    }

    if (input.address || input.gnrBnr) {
      const label = `Lindal Modul Situasjonsplan | ${input.address || ''} | Gnr/Bnr ${input.gnrBnr || '-'}`;
      const basePt = (input.teig && input.teig[0]) ? input.teig[0] : [0, 0];
      out.push(...dxfText('TEKST', basePt[0], basePt[1] - 2.5, label, 0.9));
    }

    out.push('0', 'ENDSEC', '0', 'EOF', '');
    return out.join('\r\n');
  }

  function toGeoJsonRing(ringLatLon) {
    if (!Array.isArray(ringLatLon) || ringLatLon.length < 3) return null;
    const coords = ringLatLon.map(([lat, lon]) => [lon, lat]);
    const f = coords[0], l = coords[coords.length - 1];
    if (f[0] !== l[0] || f[1] !== l[1]) coords.push([f[0], f[1]]);
    return [coords];
  }

  function generateGeoJSON(input = {}) {
    const features = [];
    const teigCoords = toGeoJsonRing(input.teigRing);
    if (teigCoords) {
      features.push({
        type: 'Feature',
        properties: { layer: 'teig', address: input.address || '', gnrBnr: input.gnrBnr || '' },
        geometry: { type: 'Polygon', coordinates: teigCoords }
      });
    }
    const setbackCoords = toGeoJsonRing(input.setbackRing);
    if (setbackCoords) {
      features.push({
        type: 'Feature',
        properties: { layer: 'frisone_pbl_29_4' },
        geometry: { type: 'Polygon', coordinates: setbackCoords }
      });
    }
    const houseCoords = toGeoJsonRing(input.houseRing);
    if (houseCoords) {
      features.push({
        type: 'Feature',
        properties: { layer: 'nytt_tiltak', name: 'Lindal Modul' },
        geometry: { type: 'Polygon', coordinates: houseCoords }
      });
    }
    return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
  }

  return {
    generateDXF,
    generateGeoJSON
  };
});
