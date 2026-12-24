import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const IfcEngine = require(path.join(ROOT, 'js/ifc-engine.js'));
const Regulation = require(path.join(ROOT, 'js/regulation.js'));

let JSDOM = null;
try {
  ({ JSDOM } = require('jsdom'));
} catch {
  try {
    ({ JSDOM } = require('/tmp/node_pkgs/node_modules/jsdom'));
  } catch {
    JSDOM = null;
  }
}

/* ============================================================================
   SUITE 1: IFC GlobalId, ISO-10303-21 STEP Strenger & Georeferering
   ============================================================================ */
test('IFC GlobalId: genererer gyldige 22-tegns komprimerte Base64 ID-er og avviser ugyldige UUID-er', () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const gid = IfcEngine.toIfcGuid(`seed_${i}`);
    assert.equal(gid.length, 22);
    assert.equal(IfcEngine.isValidIfcGuid(gid), true, `Ugyldig GUID: ${gid}`);
    seen.add(gid);
  }
  assert.equal(seen.size, 300, 'Alle 300 GUID-er skal være unike');
  assert.equal(IfcEngine.toIfcGuid('fast_seed'), IfcEngine.toIfcGuid('fast_seed'), 'Deterministisk for samme seed');

  // Ugyldige varianter som Archicad/Solibri avviser
  assert.equal(IfcEngine.isValidIfcGuid('10000000-0000-0000-0000-000000000001'), false);
  assert.equal(IfcEngine.isValidIfcGuid('9abcdefghijklmnopqrstu'), false); // første tegn > '3'
  assert.equal(IfcEngine.isValidIfcGuid('1abc+def/ghij=klmnopqr'), false); // standard base64 tegn +/=
  assert.equal(IfcEngine.isValidIfcGuid('kort'), false);
  assert.equal(IfcEngine.isValidIfcGuid(null), false);
});

test('STEP streng-koding: norske æøåÆØÅ og spesialtegn kodes som ren ASCII med \\X2\\...\\X0\\', () => {
  const original = "Grenstøl Sør-Øst — Bærende yttervegg (38,5 m² ±1 mm) 'Lindal'";
  const encoded = IfcEngine.encodeStepString(original);
  assert.match(encoded, /^'[\x20-\x7E]*'$/, 'Encoded STEP string må kun inneholde 7-bit printbar ASCII');
  assert.ok(encoded.includes('\\X2\\00F8\\X0\\'), 'ø skal kodes som \\X2\\00F8\\X0\\');
  assert.ok(encoded.includes('\\X2\\00E6\\X0\\'), 'æ skal kodes som \\X2\\00E6\\X0\\');
  assert.equal(IfcEngine.decodeStepString(encoded), original);
});

test('Kartverket desimalgrader konverteres korrekt til IFC DMS sammensatt vinkel', () => {
  const latDms = IfcEngine.decimalToIfcDms(58.6128);
  const lonDms = IfcEngine.decimalToIfcDms(8.9010);
  assert.match(latDms, /^\(58,36,46,\d+\)$/);
  assert.match(lonDms, /^\(8,54,3,\d+\)$/);
  assert.match(IfcEngine.decimalToIfcDms(-12.5), /^\(-12,-30,0,0\)$/); // IFC IfcCompoundPlaneAngleMeasure: alle ledd har samme fortegn
  assert.equal(IfcEngine.decimalToIfcDms(0), '(0,0,0,0)');
});

/* ============================================================================
   SUITE 2: Parametrisk 3D BIM-Generator (IFC2X3 & IFC4, Takformer & Grenseverdier)
   ============================================================================ */
test('generateModularBuildingIFC: 100/100 BIM-score på tvers av IFC2X3/IFC4 og alle takformer', () => {
  for (const schema of ['IFC2X3', 'IFC4']) {
    for (const roofType of ['saltak', 'pulttak', 'flatt']) {
      const res = IfcEngine.generateModularBuildingIFC({
        schema,
        projectName: `Test_${schema}_${roofType}`,
        moduleCount: 3,
        moduleWidth: 3.9,
        moduleLength: 10.2,
        floors: 2,
        roofType,
        cladding: 'Brent tre',
        rooms: [
          { name: 'Stue / Kjøkken', area: 42, floor: 1 },
          { name: 'Hovedsoverom', area: 16, floor: 2 }
        ]
      });

      assert.ok(res.ifcContent.includes(`FILE_SCHEMA(('${schema}'));`));
      assert.ok(!res.ifcContent.includes('NaN'), 'Ingen NaN i IFC-utdata');
      assert.ok(!res.ifcContent.includes('Infinity'), 'Ingen Infinity i IFC-utdata');

      const audit = IfcEngine.auditIFC(res.ifcContent);
      assert.equal(audit.valid, true);
      assert.equal(audit.score, 100, `Forventet 100 score for ${schema}/${roofType}, fikk ${audit.score}: ${JSON.stringify(audit.issues)}`);
      assert.equal(audit.counts.proxies, 0);
      assert.equal(audit.counts.invalidGuids, 0);
      assert.equal(audit.counts.missingGeometry, 0);
      assert.equal(audit.counts.orphanElements, 0);
      assert.equal(audit.counts.danglingRefs, 0);
      assert.equal(audit.counts.assemblies, 6); // 3 moduler * 2 etasjer
      assert.equal(audit.counts.spaces, 2);
      assert.equal(audit.counts.roofs, 1);
      assert.ok(audit.counts.classifications >= 7);
    }
  }
});

test('generateModularBuildingIFC: tåler ekstreme/ugyldige grenseverdier uten krasj eller NaN', () => {
  const res = IfcEngine.generateModularBuildingIFC({
    schema: 'ukjent_skjema',
    moduleCount: -10,
    moduleWidth: 999,
    moduleLength: 0,
    floors: -3,
    lat: NaN,
    lon: undefined,
    elevation: Infinity
  });
  assert.equal(res.schema, 'IFC2X3');
  assert.ok(!res.ifcContent.includes('NaN'));
  const audit = IfcEngine.auditIFC(res.ifcContent);
  assert.equal(audit.valid, true);
  assert.equal(audit.score, 100);
});

/* ============================================================================
   SUITE 3: STEP-Parser, Kvalitetskontroll & AI IFC-Eksportvask (enhanceIFC)
   ============================================================================ */
test('parseIFC & auditIFC: håndterer tomme, korrupte og avkuttede filer trygt', () => {
  for (const bad of ['', 'hei verden', '{"json":true}', 'ISO-10303-21;\nDATA;\n#1=IFCPROJECT(']) {
    const parsed = IfcEngine.parseIFC(bad);
    assert.equal(parsed.validStep, false);
    const audit = IfcEngine.auditIFC(bad);
    assert.equal(audit.valid, false);
    assert.equal(audit.score, 0);
    const enh = IfcEngine.enhanceIFC(bad);
    assert.equal(enh.valid, false);
  }
});

test('enhanceIFC: vasker rå Archicad- og Revit-eksport fra lav score og 8 Proxyer til 100/100 feilfri BIM', () => {
  for (const preset of ['archicad', 'revit']) {
    const raw = IfcEngine.generateSampleDirtyIFC(preset);
    const before = IfcEngine.auditIFC(raw);

    assert.equal(before.valid, true);
    assert.equal(before.counts.proxies, 8);
    assert.ok(before.counts.invalidGuids > 0);
    assert.ok(before.counts.maxCoordDistanceM > 500000);
    assert.equal(before.counts.duplicateMaterials, 2);
    assert.equal(before.counts.orphanElements, 4);
    assert.ok(before.score < 35);

    for (const targetSchema of ['IFC2X3', 'IFC4']) {
      const cleaned = IfcEngine.enhanceIFC(raw, { targetSchema });
      assert.equal(cleaned.valid, true);
      assert.equal(cleaned.reclassifiedCount, 8);
      assert.equal(cleaned.afterAudit.schema, targetSchema);
      assert.equal(cleaned.afterAudit.counts.proxies, 0);
      assert.equal(cleaned.afterAudit.counts.walls, 3);
      assert.equal(cleaned.afterAudit.counts.slabs, 2);
      assert.equal(cleaned.afterAudit.counts.roofs, 1);
      assert.equal(cleaned.afterAudit.counts.windows, 1);
      assert.equal(cleaned.afterAudit.counts.doors, 1);
      assert.equal(cleaned.afterAudit.counts.invalidGuids, 0);
      assert.equal(cleaned.afterAudit.counts.orphanElements, 0);
      assert.equal(cleaned.afterAudit.counts.duplicateMaterials, 0);
      assert.equal(cleaned.afterAudit.counts.danglingRefs, 0);
      assert.ok(cleaned.afterAudit.counts.maxCoordDistanceM < 100);
      assert.ok(cleaned.ifcContent.includes('Pset_LindalGeoref'));
      assert.equal(cleaned.afterAudit.score, 100);

      // Idempotens: ny vask på allerede vasket fil skal beholde 100/100 uten duplikater eller brutte referanser
      const secondPass = IfcEngine.enhanceIFC(cleaned.ifcContent, { targetSchema });
      assert.equal(secondPass.valid, true);
      assert.equal(secondPass.afterAudit.score, 100);
      assert.equal(secondPass.afterAudit.counts.danglingRefs, 0);
    }
  }
});

test('enhanceIFC: reparerer minimal ødelagt IFC som mangler både etasje (IfcBuildingStorey) og 3D-geometri ($)', () => {
  const brokenLegacyIfc = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]'),'2;1');
FILE_NAME('legacy.ifc','2026-12-04T10:00:00',('A'),('B'),'C','LegacyCAD','');
FILE_SCHEMA(('IFC2X3'));
ENDSEC;
DATA;
#1=IFCORGANIZATION($,'Lindal Modul AS',$,$,$);
#2=IFCAPPLICATION(#1,'1.0','Legacy','LEG');
#3=IFCPERSON($,'Arkitekt',$,$,$,$,$,$);
#4=IFCPERSONANDORGANIZATION(#3,#1,$);
#5=IFCOWNERHISTORY(#4,#2,$,.ADDED.,$,$,$,$);
#6=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);
#9=IFCUNITASSIGNMENT((#6));
#10=IFCCARTESIANPOINT((0.,0.,0.));
#11=IFCDIRECTION((0.,0.,1.));
#12=IFCDIRECTION((1.,0.,0.));
#13=IFCAXIS2PLACEMENT3D(#10,#11,#12);
#14=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#13,$);
#15=IFCPROJECT('bad-guid-1',#5,'Legacy Prosjekt',$,$,$,$,(#14),#9);
#16=IFCLOCALPLACEMENT($,#13);
#17=IFCBUILDING('bad-guid-2',#5,'Bygg uten etasje',$,$,#16,$,$,.ELEMENT.,$,$,$);
#18=IFCRELAGGREGATES('bad-guid-3',#5,'P2B',$,#15,(#17));
#20=IFCBUILDINGELEMENTPROXY('bad-guid-4',#5,'Yttervegg uten geometri',$,$,#16,$,$,.ELEMENT.);
ENDSEC;
END-ISO-10303-21;`;

  const before = IfcEngine.auditIFC(brokenLegacyIfc);
  assert.equal(before.counts.storeys, 0);
  assert.equal(before.counts.missingGeometry, 1);

  const fixed = IfcEngine.enhanceIFC(brokenLegacyIfc, { targetSchema: 'IFC2X3' });
  assert.equal(fixed.valid, true);
  assert.equal(fixed.afterAudit.counts.storeys, 1);
  assert.equal(fixed.afterAudit.counts.missingGeometry, 0);
  assert.equal(fixed.afterAudit.counts.proxies, 0);
  assert.equal(fixed.afterAudit.counts.walls, 1);
  assert.equal(fixed.afterAudit.score, 100);
});

/* ============================================================================
   SUITE 4: glTF 2.0 & NS 3451 CSV Mengdeliste
   ============================================================================ */
test('exportGLTF: genererer gyldig glTF 2.0 med binær base64-buffer og feilfrie indekser', () => {
  for (const roofType of ['saltak', 'pulttak', 'flatt']) {
    const out = IfcEngine.exportGLTF({ projectName: 'GltfTest', moduleCount: 3, floors: 2, roofType });
    const gltf = JSON.parse(out.gltfJson);
    assert.equal(gltf.asset.version, '2.0');
    assert.ok(out.vertexCount > 40);
    assert.ok(out.triangleCount > 20);

    const uri = gltf.buffers[0].uri;
    assert.ok(uri.startsWith('data:application/octet-stream;base64,'));
    const rawBytes = Buffer.from(uri.split(',')[1], 'base64');
    assert.equal(rawBytes.byteLength, gltf.buffers[0].byteLength);

    const posView = gltf.bufferViews[0];
    const idxView = gltf.bufferViews[1];
    const floats = new Float32Array(rawBytes.buffer, rawBytes.byteOffset + posView.byteOffset, posView.byteLength / 4);
    const indices = new Uint16Array(rawBytes.buffer, rawBytes.byteOffset + idxView.byteOffset, idxView.byteLength / 2);

    for (const f of floats) assert.ok(Number.isFinite(f));
    for (const idx of indices) assert.ok(idx >= 0 && idx < out.vertexCount);
  }
});

test('exportCSVQuantities: produserer Excel-kompatibel UTF-8 BOM CSV med NS 3451 og riktig sitering', () => {
  const csv = IfcEngine.exportCSVQuantities([
    { id: 'W-1', ifcClass: 'IfcWall', ns3451: '231', storey: '1. Etasje', module: 'E1-M1', name: 'Yttervegg; "Sør"', areaM2: 27.03, volumeM3: 7.03 }
  ]);
  assert.ok(csv.startsWith('\uFEFFID / Tag;IFC-klasse;NS 3451-kode;'));
  assert.ok(csv.includes('231;Bærende yttervegger (Bindingsverk/Element);'));
  assert.ok(csv.includes('"Yttervegg; ""Sør"""'));
  assert.ok(csv.includes('27,03;7,03'));
});

/* ============================================================================
   SUITE 5: Kundens Regulerings- og Utnyttelsesmotor (Tilbygg vs. Ubebygd tomt)
   ============================================================================ */
test('Regulation.evaluateFeasibility: beregner eksakt rest-BYA, høyder og PBL § 29-4 for tilbygg', () => {
  const r = Regulation.evaluateFeasibility({
    scenario: 'tilbygg',
    profileId: 'smahus',
    plotAreaSqm: 780,
    existingByaSqm: 118,
    maxByaPct: 25,
    parkingSpaces: 2,
    maxGesims: 6.5,
    maxMone: 8.5,
    habitable: true
  });
  assert.equal(r.valid, true);
  assert.equal(r.maxAllowedByaSqm, 195);
  assert.equal(r.parkingByaSqm, 36);
  assert.equal(r.remainingByaSqm, 41); // 195 - 118 - 36
  assert.equal(r.pblStandardSetbackM, 4.0);
  assert.ok(r.lindalFit.includes('41 m²'));
});

test('Regulation.evaluateFeasibility: håndterer fullt utnyttet tomt, høy gesims (>8m -> H/2), kystsone og SAK10 § 4-1', () => {
  const full = Regulation.evaluateFeasibility({
    scenario: 'tilbygg',
    plotAreaSqm: 600,
    existingByaSqm: 130,
    maxByaPct: 25,
    parkingSpaces: 2
  });
  assert.equal(full.valid, true);
  assert.equal(full.remainingByaSqm, 0);
  assert.equal(full.overUtilizedSqm, 16); // (130+36) - 150
  assert.ok(full.lindalFit.includes('påbygg'));

  const tallCoastal = Regulation.evaluateFeasibility({
    scenario: 'nybygg',
    address: 'Strandveien 12, Grimstad',
    plotAreaSqm: 1000,
    maxGesims: 9.4,
    maxMone: 11.0
  });
  assert.equal(tallCoastal.profileId, 'kyst');
  assert.equal(tallCoastal.coastalZone, true);
  assert.equal(tallCoastal.pblStandardSetbackM, 4.7); // 9.4 / 2

  const exemptShed = Regulation.evaluateFeasibility({
    scenario: 'tilbygg',
    plotAreaSqm: 900,
    existingByaSqm: 100,
    maxByaPct: 25,
    habitable: false
  });
  assert.ok(exemptShed.permitSummary.includes('SAK10 § 4-1'));
});

test('Regulation.evaluateFeasibility: avviser ugyldige tall, boolske verdier og negativ eksisterende BYA', () => {
  for (const bad of [
    { plotAreaSqm: 0 },
    { plotAreaSqm: -500 },
    { plotAreaSqm: NaN },
    { plotAreaSqm: true },
    { plotAreaSqm: '' },
    { scenario: 'tilbygg', plotAreaSqm: 500, existingByaSqm: 600 },
    { scenario: 'tilbygg', plotAreaSqm: 500, existingByaSqm: -10 }
  ]) {
    const res = Regulation.evaluateFeasibility(bad);
    assert.equal(res.valid, false, `Skulle avvist input: ${JSON.stringify(bad)}`);
    assert.ok(typeof res.error === 'string' && res.error.length > 5);
  }
});

/* ============================================================================
   SUITE 6: Geo, Sun & Lindal AI Kunnskapsmotor i VM
   ============================================================================ */
test('Geo, Sun & AI.local: geometriske beregninger, soltimer og AI-svar på IFC og tilbygg', () => {
  const ctx = {
    console,
    Math,
    Date,
    Intl,
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { getElementById: () => null, querySelectorAll: () => [] }
  };
  vm.createContext(ctx);
  for (const rel of ['js/geo.js', 'js/sun.js', 'js/ai.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx);
  }

  const Geo = vm.runInContext('Geo', ctx);
  const Sun = vm.runInContext('Sun', ctx);
  const AI = vm.runInContext('AI', ctx);

  const rect = Geo.rect(0, 0, 12, 8, 180);
  assert.ok(Math.abs(Geo.area(rect) - 96) < 1e-6);
  assert.equal(Geo.inside([0, 0], rect), true);
  assert.equal(Geo.inside([20, 20], rect), false);

  const eqDay = Sun.dayLength({ y: 2026, m: 2, d: 20 }, 58.61, 8.90);
  const suDay = Sun.dayLength({ y: 2026, m: 5, d: 21 }, 58.61, 8.90);
  const wiDay = Sun.dayLength({ y: 2026, m: 11, d: 21 }, 58.61, 8.90);
  assert.ok(suDay.hours > eqDay.hours && eqDay.hours > wiDay.hours);
  const suSouth = Sun.sunHours([0, 0], 180, { y: 2026, m: 5, d: 21 }, 58.61, 8.90, [], 0.5, false);
  const wiSouth = Sun.sunHours([0, 0], 180, { y: 2026, m: 11, d: 21 }, 58.61, 8.90, [], 0.5, false);
  assert.ok(suSouth.hours > wiSouth.hours);

  const ifcReply = AI.local('Jeg liker ikke IFC-formatet fra Archicad, kan AI gjøre eksporten bedre?');
  assert.ok(ifcReply.includes('IfcBuildingElementProxy') && ifcReply.includes('NS 3451'));

  const extReply = AI.local('Hvor mye kan jeg bygge på huset mitt og hva er maks gesimshøyde?');
  assert.ok(extReply.includes('Rest-BYA') && extReply.includes('PBL § 29-4'));
});

/* ============================================================================
   SUITE 7: Full JSDOM E2E-testing av alle 4 HTML-sider
   ============================================================================ */
function installCanvasStub(win) {
  win.HTMLCanvasElement.prototype.getContext = function () {
    return {
      clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
      closePath() {}, fill() {}, stroke() {}, save() {}, restore() {}, scale() {},
      setTransform() {}, setLineDash() {}, fillText() {}, arc() {},
      measureText: () => ({ width: 40 })
    };
  };
  win.HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ width: 520, height: 300, top: 0, left: 0 });
  win.URL.createObjectURL = () => 'blob:test-url';
  win.URL.revokeObjectURL = () => {};
  win.HTMLElement.prototype.scrollIntoView = () => {};
  win.requestAnimationFrame = (cb) => { cb(); return 1; };
  // Forhindre faktisk<a>-klikk navigasjon under filnedlasting i JSDOM
  win.HTMLAnchorElement.prototype.click = function () {};
}

test('JSDOM E2E (ifc-arkitekt.html): laster rå Archicad-fil, kjører AI-vask til 100/100 og bytter CAD-guide', { skip: !JSDOM }, () => {
  const html = fs.readFileSync(path.join(ROOT, 'ifc-arkitekt.html'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://tussienorway.github.io/lindal-modul/ifc-arkitekt.html' });
  installCanvasStub(dom.window);

  dom.window.eval(fs.readFileSync(path.join(ROOT, 'js/ifc-engine.js'), 'utf8'));
  dom.window.eval(fs.readFileSync(path.join(ROOT, 'js/ifc-workbench.js'), 'utf8'));

  const doc = dom.window.document;
  assert.equal(doc.getElementById('bimScoreCircle').textContent, '16');
  assert.ok(doc.getElementById('qtoTableBody').textContent.includes('IFCBUILDINGELEMENTPROXY'));

  // Klikk AI-vask
  doc.getElementById('btnRunIfcClean').click();
  assert.equal(doc.getElementById('bimScoreCircle').textContent, '100');
  assert.equal(doc.getElementById('changelogWrap').classList.contains('hidden'), false);
  assert.ok(!doc.getElementById('qtoTableBody').textContent.includes('IFCBUILDINGELEMENTPROXY'));

  // Bytt til Revit eksportoppskrift
  doc.querySelector('.cad-tab[data-cad="revit"]').click();
  assert.ok(doc.getElementById('cadGuideTitle').textContent.includes('Revit'));
});

test('JSDOM E2E (index.html): Tilbygg/Nybygg-kalkulator, overføring til planlegger og ekte 3D IFC-eksport', { skip: !JSDOM }, () => {
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  // Fjern eksterne <script src="..."> slik at vi laster lokale skript kontrollert i ekte <script>-tagger
  html = html.replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://tussienorway.github.io/lindal-modul/index.html' });
  installCanvasStub(dom.window);

  // Lettvekts Leaflet-stub for headless DOM
  const chainLayer = () => ({
    addTo() { return this; }, clearLayers() {}, on() { return this; },
    bindTooltip() { return this; }, setLatLng() {}, getBounds: () => ({ pad: () => ({}) })
  });
  dom.window.L = {
    map: () => ({ setView() { return this; }, createPane: () => ({ style: {} }), on() {}, removeLayer() {}, fitBounds() {} }),
    tileLayer: chainLayer,
    layerGroup: chainLayer,
    polygon: chainLayer,
    polyline: chainLayer,
    circleMarker: chainLayer,
    marker: chainLayer,
    divIcon: () => ({})
  };
  dom.window.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });

  for (const scriptRel of ['js/geo.js', 'js/sun.js', 'js/data.js', 'js/ifc-engine.js', 'js/regulation.js', 'js/viewer3d.js', 'js/planner.js', 'js/ai.js', 'js/main.js']) {
    const sc = dom.window.document.createElement('script');
    sc.textContent = fs.readFileSync(path.join(ROOT, scriptRel), 'utf8');
    dom.window.document.body.appendChild(sc);
  }
  dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));

  const doc = dom.window.document;
  assert.ok(doc.getElementById('regResultCard').textContent.includes('Rest-BYA til tilbygg'));

  // Bytt til Ubebygd tomt (Nybygg) og endre tomteareal
  doc.querySelector('#regScenarioTabs .reg-tab[data-scen="nybygg"]').click();
  doc.getElementById('regPlotArea').value = '1000';
  doc.getElementById('regPlotArea').dispatchEvent(new dom.window.Event('input'));
  assert.ok(doc.getElementById('regResultCard').textContent.includes('Ubebygd tomt (Nybygg)'));

  // Overfør til 3D-planlegger
  doc.getElementById('btnApplyRegToPlanner').click();
  assert.equal(doc.querySelector('.step.active').dataset.step, '2');

  // Eksporter 3D IFC fra Viewer3D og verifiser 100/100 BIM-kvalitet via global script-tilgang
  const exportedJson = dom.window.eval('JSON.stringify(Viewer3D.exportIFC("IFC2X3"))');
  const exported = JSON.parse(exportedJson);
  assert.ok(exported && exported.ifcContent.includes('IFCELEMENTASSEMBLY'));
  const audit = IfcEngine.auditIFC(exported.ifcContent);
  assert.equal(audit.score, 100);
  assert.equal(audit.counts.proxies, 0);
  dom.window.close();
});

test('JSDOM E2E (jev-arkitekt.html & studio.html): Jev eskalering og Studio innebygde tester inkl. IFC IfcSpace', { skip: !JSDOM }, () => {
  // 1. jev-arkitekt.html
  const jevHtml = fs.readFileSync(path.join(ROOT, 'jev-arkitekt.html'), 'utf8');
  const jevDom = new JSDOM(jevHtml, { runScripts: 'outside-only', url: 'https://tussienorway.github.io/lindal-modul/jev-arkitekt.html' });
  jevDom.window.eval(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8'));
  jevDom.window.eval(fs.readFileSync(path.join(ROOT, 'js/jev-demo.js'), 'utf8'));

  const jevDoc = jevDom.window.document;
  jevDoc.querySelector('.case-btn[data-case="tvedestrand"]').click();
  assert.equal(jevDoc.getElementById('escBanner').classList.contains('show'), true);
  assert.ok(jevDoc.getElementById('apiResPre').textContent.includes('"confidence": 0.58'));

  // 2. studio.html
  const studioHtml = fs.readFileSync(path.join(ROOT, 'studio.html'), 'utf8');
  const studioDom = new JSDOM(studioHtml, { runScripts: 'outside-only', url: 'https://tussienorway.github.io/lindal-modul/studio.html' });
  installCanvasStub(studioDom.window);
  studioDom.window.eval(fs.readFileSync(path.join(ROOT, 'js/ifc-engine.js'), 'utf8'));

  // Kjør inline studio-scriptet
  const scripts = studioDom.window.document.querySelectorAll('script:not([src])');
  scripts.forEach(s => studioDom.window.eval(s.textContent));
  studioDom.window.dispatchEvent(new studioDom.window.Event('DOMContentLoaded'));

  const studioReport = studioDom.window.LindalStudio.runTests();
  assert.equal(studioReport.passed, true, JSON.stringify(studioReport.results));
  assert.equal(studioReport.total, 6);
});

/* ============================================================================
   SUITE 8: Data.searchAddress exactMatch, Geo.offsetInward & Viewer3D i VM
   ============================================================================ */
test('Data.searchAddress: skiller eksakt husnummer-treff fra fuzzy nabo-treff og støtter gnr/bnr', async () => {
  const seenUrls = [];
  const ctx = {
    console,
    Math,
    URLSearchParams,
    encodeURIComponent,
    DOMParser: class {},
    fetch: async (url) => {
      seenUrls.push(url);
      if (url.includes('gardsnummer=42')) {
        return {
          ok: true,
          json: async () => ({
            adresser: [{
              adressetekst: 'Vennevannsveien 5',
              adressenavn: 'Vennevannsveien',
              nummer: 5,
              postnummer: '4900',
              poststed: 'TVEDESTRAND',
              kommunenavn: 'TVEDESTRAND',
              kommunenummer: '4213',
              gardsnummer: 42,
              bruksnummer: 17,
              representasjonspunkt: { lat: 58.6128, lon: 8.901 }
            }]
          })
        };
      }
      return {
        ok: true,
        json: async () => ({
          adresser: [
            {
              adressetekst: 'Vennevannsveien 5',
              adressenavn: 'Vennevannsveien',
              nummer: 5,
              postnummer: '4900',
              poststed: 'TVEDESTRAND',
              kommunenavn: 'TVEDESTRAND',
              kommunenummer: '4213',
              gardsnummer: 42,
              bruksnummer: 1,
              representasjonspunkt: { lat: 58.6128, lon: 8.901 }
            },
            {
              adressetekst: 'Vennevannsveien 52',
              adressenavn: 'Vennevannsveien',
              nummer: 52,
              postnummer: '4900',
              poststed: 'TVEDESTRAND',
              kommunenavn: 'TVEDESTRAND',
              kommunenummer: '4213',
              gardsnummer: 42,
              bruksnummer: 9,
              representasjonspunkt: { lat: 58.6135, lon: 8.902 }
            }
          ]
        })
      };
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8'), ctx);
  const Data = vm.runInContext('Data', ctx);

  const hits = await Data.searchAddress('Vennevannsveien 5, Tvedestrand');
  assert.equal(hits.length, 2);
  assert.equal(hits[0].exact, true);
  assert.equal(hits[1].exact, false, 'Vennevannsveien 52 skal ikke markeres som eksakt treff for 5');

  const gnrHits = await Data.searchAddress('42/17 Tvedestrand');
  assert.equal(gnrHits.length, 1);
  assert.equal(gnrHits[0].gnr, 42);
  assert.ok(seenUrls.some(u => u.includes('gardsnummer=42&bruksnummer=17')));
});

test('Geo.offsetInward & polysIntersect: beregner 4 m frisone og kollisjon på rektangel/trekant', () => {
  const ctx = { console, Math };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/geo.js'), 'utf8'), ctx);
  const Geo = vm.runInContext('Geo', ctx);

  // 20x30 m rektangel = 600 m², 4 m innover => 12x22 m = 264 m²
  const plot = [[0, 0], [20, 0], [20, 30], [0, 30]];
  const inner = Geo.offsetInward(plot, 4);
  assert.ok(Math.abs(Geo.area(inner) - 264) < 1e-4, `Forventet 264 m², fikk ${Geo.area(inner)}`);

  // Trekant med grunnlinje 30 m, høyde 30 m -> 450 m²
  const tri = [[0, 0], [30, 0], [15, 30]];
  const innerTri = Geo.offsetInward(tri, 4);
  assert.ok(Geo.area(innerTri) > 0 && Geo.area(innerTri) < Geo.area(tri));

  const a = Geo.rect(10, 15, 10, 6, 180);
  const b = Geo.rect(12, 15, 8, 6, 180);
  const c = Geo.rect(50, 50, 8, 6, 180);
  assert.equal(Geo.polysIntersect(a, b), true);
  assert.equal(Geo.polysIntersect(a, c), false);
});

test('Viewer3D: eksporterer gyldig IFC2X3, glTF 2.0 og OBJ i isolert VM', () => {
  const downloads = [];
  const inputs = {
    modCount: '4',
    modLen: '10.5',
    modWidth: '3.9',
    floors: '2',
    roof: 'pult',
    level: 'modul'
  };
  const ctx = {
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Map,
    Set,
    JSON,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    Float32Array,
    Uint8Array,
    Uint16Array,
    IfcEngine,
    Blob: class {
      constructor(parts, opts) {
        this.text = parts.join('');
        this.type = opts?.type;
      }
    },
    URL: {
      createObjectURL: (blob) => { downloads.push(blob); return 'blob:vm'; },
      revokeObjectURL: () => {}
    },
    document: {
      getElementById: (id) => (id in inputs ? { value: inputs[id] } : null),
      createElement: () => ({ click() {}, href: '', download: '' }),
      body: { appendChild() {}, removeChild() {} }
    },
    window: { addEventListener() {} },
    setTimeout: (fn) => fn()
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/viewer3d.js'), 'utf8'), ctx);
  const Viewer3D = vm.runInContext('Viewer3D', ctx);

  const ifcRes = Viewer3D.exportIFC('IFC2X3');
  assert.ok(ifcRes && ifcRes.ifcContent.includes('.SHED_ROOF.'), 'pult fra UI skal mappes til .SHED_ROOF.');
  const audit = IfcEngine.auditIFC(ifcRes.ifcContent);
  assert.equal(audit.score, 100);

  const gltfRes = Viewer3D.exportGLTF();
  const gltf = JSON.parse(gltfRes.gltfJson);
  assert.equal(gltf.asset.version, '2.0');

  Viewer3D.exportOBJ();
  const objBlob = downloads[downloads.length - 1];
  assert.ok(objBlob && objBlob.text.includes('o LindalModulBygg') && objBlob.text.includes('\nf '));
});

/* ============================================================================
   SUITE 9: ProjectStore — Delt prosjekttilstand & Delbar tomtelenke (Ticket 01)
   ============================================================================ */
test('ProjectStore: round-trip av tilstand via Delbar tomtelenke (#p=...) og localStorage', () => {
  const ProjectStore = require(path.join(ROOT, 'js/project-store.js'));
  const storeMem = new Map();
  const storageStub = {
    getItem: (k) => storeMem.get(k) ?? null,
    setItem: (k, v) => storeMem.set(k, String(v))
  };

  const sample = {
    address: { text: 'Vennevannsveien 5', sted: '4900 Tvedestrand', kommune: 'Tvedestrand', lat: 58.6128, lon: 8.901, gnrBnr: '42/1' },
    plotAreaSqm: 1250,
    scenario: 'tilbygg',
    profileId: 'kyst',
    existingByaSqm: 118,
    building: { modCount: 3, modLen: 10.2, modWidth: 3.9, floors: 2, roof: 'saltak', level: 'modul', cladding: 'Malmfuru' },
    placement: { cx: 4.5, cy: -2.0, facing: 210 },
    rooms: [{ id: 'r1', name: 'Stue / Kjøkken', area: 38.5, floor: 1, windowAreaM2: 4.8 }]
  };

  const saved = ProjectStore.save(sample, { storage: storageStub });
  assert.equal(saved.address.kommune, 'Tvedestrand');
  assert.equal(saved.building.modCount, 3);
  assert.equal(saved.rooms[0].name, 'Stue / Kjøkken');

  const url = ProjectStore.encodeShareUrl(saved, 'https://tussienorway.github.io/lindal-modul/index.html');
  assert.ok(url.includes('#p='), `Forventet #p= i Delbar tomtelenke: ${url}`);

  const hash = url.slice(url.indexOf('#'));
  const decoded = ProjectStore.decodeShareHash(hash);
  assert.ok(decoded && decoded.address.text === 'Vennevannsveien 5');
  assert.equal(decoded.plotAreaSqm, 1250);
  assert.equal(decoded.placement.facing, 210);
  assert.equal(decoded.rooms[0].windowAreaM2, 4.8);

  // Korrupt/ugyldig hash og lagring skal aldri krasje
  assert.equal(ProjectStore.decodeShareHash('#p=%%%ugyldig%%%'), null);
  const loadedFromStorage = ProjectStore.load({ storage: storageStub, hash: '' });
  assert.equal(loadedFromStorage.address.text, 'Vennevannsveien 5');
});

/* ============================================================================
   SUITE 10: DxfExport & Data.hazards (Ticket 02)
   ============================================================================ */
test('DxfExport: genererer gyldig ASCII DXF med norske faglag og GeoJSON FeatureCollection', () => {
  const DxfExport = require(path.join(ROOT, 'js/dxf-export.js'));
  const teig = [[0, 0], [25, 0], [25, 32], [0, 32]];
  const setback = [[4, 4], [21, 4], [21, 28], [4, 28]];
  const house = [[6, 10], [18, 10], [18, 18], [6, 18]];
  const existing = [[[2, 2], [7, 2], [7, 6], [2, 6]]];
  const roads = [[[-5, -2], [30, -2]]];
  const terrainPts = [[0, 0, 40.2], [25, 0, 41.5], [25, 32, 43.1]];

  const dxf = DxfExport.generateDXF({
    address: 'Vennevannsveien 5, Tvedestrand',
    gnrBnr: '42/1',
    teig,
    setback,
    house,
    existingBuildings: existing,
    roads,
    terrainPoints: terrainPts
  });

  assert.ok(dxf.startsWith('0\r\nSECTION\r\n') || dxf.startsWith('0\nSECTION\n'));
  for (const marker of ['TABLES', 'ENTITIES', 'LWPOLYLINE', 'TEIG_GRENSE', 'BYGGEGRENSE_4M', 'NYTT_TILTAK', 'EKSISTERENDE_BYGG', 'VEG', 'TERRENG_DTM1', 'EOF']) {
    assert.ok(dxf.includes(marker), `DXF mangler ${marker}`);
  }

  const gj = JSON.parse(DxfExport.generateGeoJSON({
    address: 'Vennevannsveien 5',
    gnrBnr: '42/1',
    teigRing: [[58.6128, 8.901], [58.6128, 8.9015], [58.6131, 8.9015], [58.6131, 8.901]],
    houseRing: [[58.6129, 8.9011], [58.6129, 8.9013], [58.6130, 8.9013], [58.6130, 8.9011]]
  }));
  assert.equal(gj.type, 'FeatureCollection');
  assert.ok(gj.features.length >= 2);
});

test('Data.hazards: tolker NVE/NGU/Miljødirektoratet og tåler delvis tjenestefeil uten krasj', async () => {
  const ctx = {
    console,
    Math,
    encodeURIComponent,
    AbortController,
    setTimeout,
    clearTimeout,
    DOMParser: class {},
    fetch: async (url) => {
      if (url.includes('radonaktsomhet')) {
        return { ok: true, json: async () => ({ features: [{ properties: { radonAktsomhetGrad: 'middels' } }] }) };
      }
      if (url.includes('KvikkleireskredAktsomhet')) {
        return { ok: true, json: async () => ({ results: [{ layerName: 'KvikkleireAktsomhet', attributes: { faregrad: 'Høy' } }] }) };
      }
      if (url.includes('Flomsoner2')) {
        return { ok: false, status: 504, json: async () => ({}) };
      }
      if (url.includes('stoykart_strategisk_veg')) {
        return { ok: true, json: async () => ({ results: [{ layerId: 7, attributes: { category: 'Lden6064' } }] }) };
      }
      return { ok: true, json: async () => ({ results: [] }) };
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8'), ctx);
  const Data = vm.runInContext('Data', ctx);

  const hz = await Data.hazards(58.6128, 8.901);
  assert.equal(hz.radon.status, 'ok');
  assert.equal(hz.radon.level, 'middels');
  assert.equal(hz.quickClay.status, 'ok');
  assert.equal(hz.quickClay.hit, true);
  assert.equal(hz.flood.status, 'unavailable');
  assert.equal(hz.noise.status, 'ok');
  assert.equal(hz.noise.zone, 'gul');
  assert.equal(hz.noise.dbRange, '60–64 dB Lden');
});

/* ============================================================================
   SUITE 11: Arkitekt-kalkulatorer (NS 3940:2023, TEK17 §6-2/13-7, Transport, Nabo) (Ticket 03)
   ============================================================================ */
test('Regulation: NS 3940:2023, TEK17 § 6-2 terrenghøyde, TEK17 § 13-7 dagslys, transport & nabodok', () => {
  // NS 3940:2023
  const ns = Regulation.evaluateNs3940({ footprintSqm: 110, floors: 2, externalStorageSqm: 8, glazedBalconySqm: 6, terraceSqm: 28 });
  assert.equal(ns.braI, Math.round(110 * 2 * 0.88));
  assert.equal(ns.braE, 8);
  assert.equal(ns.braB, 6);
  assert.equal(ns.tba, 28);
  assert.equal(ns.sumBra, ns.braI + ns.braE + ns.braB);

  // TEK17 § 6-2
  const hCheck = Regulation.evaluateTek17Height({
    terrainSamples: [40.0, 41.0, 42.0, 43.0],
    plinthMoh: 41.5,
    gesimsM: 6.4,
    moneM: 8.3,
    maxGesims: 6.5,
    maxMone: 8.5
  });
  assert.equal(hCheck.avgTerrainMoh, 41.5);
  assert.equal(hCheck.effectiveGesimsM, 6.4);
  assert.equal(hCheck.compliant, true);

  // TEK17 § 13-7 dagslys: Ag >= 0.07 * A / LT
  const dl = Regulation.evaluateDaylight({
    rooms: [
      { name: 'Stue', area: 40, floor: 1, windowAreaM2: 4.5 }, // krav 0.07*40/0.68 = 4.12 -> OK
      { name: 'Soverom', area: 16, floor: 2, windowAreaM2: 1.0 } // krav 1.65 -> FAIL
    ],
    lt: 0.68,
    horizonAngleDeg: 30
  });
  assert.equal(dl.allCompliant, false);
  assert.equal(dl.rooms[0].compliant, true);
  assert.equal(dl.rooms[1].compliant, false);
  assert.ok(dl.rooms[1].requiredGlassM2 > 1.6);

  // Transport & Kran (Forskrift om bruk av kjøretøy kap. 5)
  const trNormal = Regulation.evaluateTransportAndCrane({ moduleWidthM: 2.5, roadDistM: 12, slopeM: 0.8 });
  assert.equal(trNormal.transportClass, 'normal');
  const trEscort = Regulation.evaluateTransportAndCrane({ moduleWidthM: 3.4, roadDistM: 18, slopeM: 1.0 });
  assert.equal(trEscort.transportClass, 'escort');
  const trPolice = Regulation.evaluateTransportAndCrane({ moduleWidthM: 3.9, roadDistM: 45, slopeM: 3.5 });
  assert.equal(trPolice.transportClass, 'police_review');
  assert.ok(trPolice.recommendedDelivery.includes('Elementer'));

  // PBL § 29-4 Nabodokumenter
  const docs = Regulation.generateNeighborDocs({
    address: 'Vennevannsveien 5, 4900 Tvedestrand',
    gnrBnr: '42/1',
    neighbours: [{ tekst: '42/2', meter: 18 }, { tekst: '42/8', meter: 32 }],
    proposal: { footprintSqm: 118, gesimsM: 6.4, moneM: 8.3, minDistM: 3.2, roof: 'saltak' }
  });
  assert.ok(docs.nabovarsel.includes('42/1') && docs.nabovarsel.includes('42/2'));
  assert.ok(docs.samtykke.includes('3,2 m') && docs.samtykke.includes('PBL § 29-4'));
  assert.ok(docs.dispensasjon.includes('PBL § 19-2'));
});

/* ============================================================================
   SUITE 12: ProjectStore Toveis Synkronisering, Kledning-mapping & Metadata
   ============================================================================ */
test('ProjectStore: toveis synkronisering, userModified, kledning-mapping, ifcAudit og jevSummary', () => {
  const ProjectStore = require(path.join(ROOT, 'js/project-store.js'));
  const storeMem = new Map();
  const storageStub = {
    getItem: (k) => storeMem.get(k) ?? null,
    setItem: (k, v) => storeMem.set(k, String(v)),
    removeItem: (k) => storeMem.delete(k)
  };

  // Tom lagring
  assert.deepEqual(ProjectStore.hasSaved({ storage: storageStub }), { exists: false, userModified: false, data: null });

  // Kald auto-init (userModified: false) skal ikke markere userModified=true
  ProjectStore.save({ plotAreaSqm: 820, cladding: 'mork' }, { storage: storageStub, sourcePage: 'index', userModified: false });
  const coldCheck = ProjectStore.hasSaved({ storage: storageStub });
  assert.equal(coldCheck.exists, true);
  assert.equal(coldCheck.userModified, false);
  assert.equal(coldCheck.data.building.cladding, 'mork');

  // Kledningsmapping på tvers av Tomteplanlegger <-> Studio
  assert.equal(ProjectStore.normalizeCladdingStudio('mork'), 'Brent treverk');
  assert.equal(ProjectStore.normalizeCladdingKey('Brent treverk'), 'mork');
  assert.equal(ProjectStore.normalizeCladdingStudio('furu'), 'Stående malmfuru');
  assert.equal(ProjectStore.normalizeCladdingKey('Grankledning i skoggrønn'), 'rod');

  // Bruker-redigering fra Studio med ifcAudit & jevSummary
  const updated = ProjectStore.save({
    projectName: 'Villa Tvedestrand',
    deliveryLevel: 'Prefabrikkerte bygningselementer',
    building: { modCount: 4, modLen: 11.4, modWidth: 3.8, floors: 2, roof: 'pult', cladding: 'Brent treverk' },
    ifcAudit: { score: 100, schema: 'IFC4', fileName: 'villa.ifc', proxies: 0, walls: 12 },
    jevSummary: { mode: 'nybygg', bya: 173, floors: 2, gesims: 6.4, mone: 8.3, dist: 4.5, roof: 'pulttak', habitable: true, confidence: 0.91, dispRisk: 8, permit: 'soknadspliktig_med_ansvarsrett', delivery: 'Komplette moduler' }
  }, { storage: storageStub, sourcePage: 'studio', userModified: true });

  assert.equal(updated.userModified, true);
  assert.equal(updated.sourcePage, 'studio');
  assert.equal(updated.building.level, 'kledd');
  assert.equal(updated.ifcAudit.score, 100);
  assert.equal(updated.ifcAudit.schema, 'IFC4');
  assert.equal(updated.jevSummary.bya, 173);

  // Senere passiv lagring (userModified: false) skal bevare userModified: true
  const afterPassive = ProjectStore.save({ plotAreaSqm: 900 }, { storage: storageStub, userModified: false });
  assert.equal(afterPassive.userModified, true);
  assert.equal(afterPassive.projectName, 'Villa Tvedestrand');

  // Round-trip gjennom Delbar tomtelenke (#p=...)
  const shareUrl = ProjectStore.encodeShareUrl(afterPassive, 'https://tussienorway.github.io/lindal-modul/studio.html');
  const decoded = ProjectStore.decodeShareHash(shareUrl.slice(shareUrl.indexOf('#')));
  assert.equal(decoded.projectName, 'Villa Tvedestrand');
  assert.equal(decoded.building.modCount, 4);
  assert.equal(decoded.ifcAudit.score, 100);
  assert.ok(ProjectStore.formatSummary(decoded).includes('Villa Tvedestrand'));

  ProjectStore.clear({ storage: storageStub });
  assert.equal(ProjectStore.hasSaved({ storage: storageStub }).exists, false);
});
