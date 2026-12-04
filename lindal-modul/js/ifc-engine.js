/* ============================================================================
   Lindal Modul — AI IFC & BIM Engine (js/ifc-engine.js)
   Løser arkitektens faktiske IFC-utfordringer mellom Archicad / Revit /
   Vectorworks og industriell modul-/elementproduksjon på Grenstøl:
   1) Ekte ISO-10303-21 IFC2X3 & IFC4 eksport med 3D SweptSolid-geometri,
      gyldige 22-tegns IFC-GUID-er, etasjer, IfcElementAssembly-moduler,
      NS 3451:2022 bygningsdelskoder, Pset_*Common og mengdelister (Qto).
   2) Sanntids STEP-parser & 7-punkts BIM-kvalitetskontrollør (0–100 poeng).
   3) AI/regelbasert IFC-Eksportvask som oppgraderer rå eksporter fra
      tegneprogram (reklassifiserer IfcBuildingElementProxy -> ekte fagklasser,
      fikser ugyldige GUID-er, nullpunkt/UTM-forskyvning, etasjekobling,
      dupliserte materialer, Pset_*Common, NS 3451 og mengdefelter).
   4) Direkte eksport til lettvekts glTF 2.0 (.gltf) og NS 3451 Mengdeliste (.csv).
   Fungerer både i nettleser (window.IfcEngine) og i Node.js (module.exports).
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IfcEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const IFC_B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';

  const NS3451_CATALOG = {
    '200': { code: '200', name: 'Bygning generelt / Rom (IfcSpace)' },
    '216': { code: '216', name: 'Direkte fundamentering / Betongsåle' },
    '222': { code: '222', name: 'Soylekonstruksjoner i tre/stål' },
    '223': { code: '223', name: 'Bjelkekonstruksjoner / Dragere' },
    '231': { code: '231', name: 'Bærende yttervegger (Bindingsverk/Element)' },
    '232': { code: '232', name: 'Ikke-bærende yttervegger / Fasadekledning' },
    '234': { code: '234', name: 'Vinduer, dører og porter i yttervegg' },
    '241': { code: '241', name: 'Bærende innervegger / Modulskillevegg' },
    '242': { code: '242', name: 'Ikke-bærende innervegger' },
    '251': { code: '251', name: 'Frittbærende dekker / Bjelkelagskassett' },
    '261': { code: '261', name: 'Primærkonstruksjon for yttertak' },
    '290': { code: '290', name: 'Prefabrikkerte rommoduler (Lindal Modul)' }
  };

  /* ---------- 1. Gyldige 22-tegns IFC Base64 GlobalIds ---------- */
  function bytesToIfcGuid(bytes) {
    // 16 bytes (128 bits) -> 22 chars: first 2 bits + 21 * 6 bits
    const out = new Array(22);
    out[0] = IFC_B64[(bytes[0] >> 6) & 0x03];
    let bitPos = 2;
    for (let i = 1; i < 22; i++) {
      const byteIdx = bitPos >> 3;
      const bitOffset = bitPos & 7;
      const combined = ((bytes[byteIdx] << 8) | (bytes[byteIdx + 1] || 0)) & 0xffff;
      const shift = 10 - bitOffset;
      out[i] = IFC_B64[(combined >> shift) & 0x3f];
      bitPos += 6;
    }
    return out.join('');
  }

  function toIfcGuid(seed) {
    const str = String(seed ?? Math.random());
    const bytes = new Uint8Array(16);
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x9e3779b9 >>> 0;
    let h3 = 0x85ebca6b >>> 0;
    let h4 = 0xc2b2ae35 >>> 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i * 17), 0x85ebca6b) >>> 0;
      h3 = Math.imul(h3 ^ (c * 31 + i), 0xc2b2ae35) >>> 0;
      h4 = Math.imul(h4 ^ ((c << 3) ^ i), 0x27d4eb2f) >>> 0;
    }
    const words = [h1, h2, h3, h4];
    for (let w = 0; w < 4; w++) {
      const v = words[w];
      bytes[w * 4] = (v >>> 24) & 0xff;
      bytes[w * 4 + 1] = (v >>> 16) & 0xff;
      bytes[w * 4 + 2] = (v >>> 8) & 0xff;
      bytes[w * 4 + 3] = v & 0xff;
    }
    // RFC 4122 v4 variant bits
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    return bytesToIfcGuid(bytes);
  }

  function isValidIfcGuid(str) {
    if (typeof str !== 'string' || str.length !== 22) return false;
    if (!'0123'.includes(str[0])) return false;
    for (let i = 1; i < 22; i++) {
      if (IFC_B64.indexOf(str[i]) === -1) return false;
    }
    return true;
  }

  /* ---------- 2. ISO-10303-21 STEP Strenger & Koordinater ---------- */
  function encodeStepString(input) {
    const str = String(input ?? '');
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code === 39) {
        out += "''";
      } else if (code === 92) {
        out += '\\\\';
      } else if (code >= 32 && code <= 126) {
        out += str[i];
      } else {
        out += '\\X2\\' + code.toString(16).toUpperCase().padStart(4, '0') + '\\X0\\';
      }
    }
    return `'${out}'`;
  }

  function decodeStepString(raw) {
    if (typeof raw !== 'string') return '';
    let s = raw.trim();
    if (s.startsWith("'") && s.endsWith("'")) {
      s = s.slice(1, -1);
    }
    s = s.replace(/\\X2\\([0-9A-Fa-f]+)\\X0\\/g, (_, hex) => {
      let chars = '';
      for (let i = 0; i + 4 <= hex.length; i += 4) {
        chars += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
      }
      return chars;
    });
    s = s.replace(/\\X\\([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    s = s.replace(/''/g, "'").replace(/\\\\/g, '\\');
    return s;
  }

  function stepReal(n, decimals = 4) {
    const val = Number(n);
    if (!Number.isFinite(val)) return '0.';
    if (Math.abs(val) < 1e-9) return '0.';
    let s = val.toFixed(decimals).replace(/0+$/, '');
    if (!s.includes('.')) s += '.';
    return s;
  }

  function decimalToIfcDms(degValue) {
    const num = Number(degValue);
    if (!Number.isFinite(num)) return '(58,36,46,0)';
    const sign = num < 0 ? -1 : 1;
    const abs = Math.abs(num);
    const deg = Math.floor(abs);
    const minFloat = (abs - deg) * 60;
    const min = Math.floor(minFloat);
    const secFloat = (minFloat - min) * 60;
    const sec = Math.floor(secFloat);
    const millionths = Math.round((secFloat - sec) * 1e6);
    return `(${sign * deg},${sign * min},${sign * sec},${sign * millionths})`;
  }

  /* ---------- 3. Parametrisk 3D BIM-Generator (IFC2X3 & IFC4) ---------- */
  function generateModularBuildingIFC(spec = {}) {
    const schema = String(spec.schema || 'IFC2X3').toUpperCase() === 'IFC4' ? 'IFC4' : 'IFC2X3';
    const isIfc4 = schema === 'IFC4';

    const modCount = Math.max(1, Math.min(12, Math.round(Number(spec.moduleCount ?? spec.modCount ?? 3))));
    const modLen = Math.max(4.0, Math.min(16.0, Number(spec.moduleLength ?? spec.modLen ?? 10.2)));
    const modWidth = Math.max(2.4, Math.min(5.0, Number(spec.moduleWidth ?? spec.modWidth ?? 3.9)));
    const floors = Math.max(1, Math.min(4, Math.round(Number(spec.floors ?? 2))));
    const roofRaw = String(spec.roofType ?? spec.roof ?? 'saltak').toLowerCase();
    const roof = roofRaw.startsWith('pult') ? 'pulttak' : (roofRaw === 'flatt' ? 'flatt' : 'saltak');
    const cladding = String(spec.cladding ?? spec.materialName ?? 'Malmfuru');
    const deliveryLevel = String(spec.deliveryLevel ?? 'Prefabrikkerte boligmoduler');
    const projectName = String(spec.projectName || `Lindal Modul ${modCount}x${floors}`);
    const address = String(spec.address || 'Vennevannsveien 5, 4900 Tvedestrand');
    const gnrBnr = String(spec.gnrBnr || '42/1');
    const lat = Number.isFinite(Number(spec.lat)) ? Number(spec.lat) : 58.6128;
    const lon = Number.isFinite(Number(spec.lon)) ? Number(spec.lon) : 8.9010;
    const elevationMoh = Number.isFinite(Number(spec.elevation)) ? Number(spec.elevation) : 42.0;
    const facingDeg = Number.isFinite(Number(spec.facingDeg)) ? Number(spec.facingDeg) : 180;
    const rooms = Array.isArray(spec.rooms) ? spec.rooms : [];

    const totalW = modCount * modWidth;
    const totalL = modLen;
    const floorH = 2.9;
    const slabT = 0.25;
    const wallT = 0.26;
    const plinthH = 0.30;
    const wallNetH = +(floorH - slabT).toFixed(3);
    const seedPrefix = `${projectName}|${modCount}|${modWidth}|${modLen}|${floors}|${roof}`;

    let nextId = 1;
    const lines = [];
    const add = (entityName, argsStr) => {
      const id = nextId++;
      lines.push(`#${id}=${entityName}(${argsStr});`);
      return `#${id}`;
    };

    let guidCounter = 1;
    const guid = (tag) => `'${toIfcGuid(`${seedPrefix}:${tag}:${guidCounter++}`)}'`;

    const unixTs = Math.floor(Date.now() / 1000);
    const isoNow = new Date().toISOString().slice(0, 19);

    // Owner & Application
    const org = add('IFCORGANIZATION', `$,${encodeStepString('Lindal Modul AS')},${encodeStepString('Prefabrikkerte boligmoduler, elementer og precut - Grenstøl, Tvedestrand')},$,$`);
    const app = add('IFCAPPLICATION', `${org},'2026.2',${encodeStepString('Lindal Modul AI BIM Engine')},'LINDAL_BIM'`);
    const person = add('IFCPERSON', `$,${encodeStepString('Arkitekter')},${encodeStepString('Lindal Modul')},$,$,$,$,$`);
    const pAndO = add('IFCPERSONANDORGANIZATION', `${person},${org},$`);
    const ownerHist = add('IFCOWNERHISTORY', `${pAndO},${app},$,.NOCHANGE.,${unixTs},$,$,${unixTs}`);

    // Units
    const uLen = add('IFCSIUNIT', '*,.LENGTHUNIT.,$,.METRE.');
    const uArea = add('IFCSIUNIT', '*,.AREAUNIT.,$,.SQUARE_METRE.');
    const uVol = add('IFCSIUNIT', '*,.VOLUMEUNIT.,$,.CUBIC_METRE.');
    const uAng = add('IFCSIUNIT', '*,.PLANEANGLEUNIT.,$,.RADIAN.');
    const uTherm = add('IFCSIUNIT', '*,.THERMODYNAMICTEMPERATUREUNIT.,$,.KELVIN.');
    const units = add('IFCUNITASSIGNMENT', `(${uLen},${uArea},${uVol},${uAng},${uTherm})`);

    // Shared Directions & World Origin
    const ptOrigin3 = add('IFCCARTESIANPOINT', '(0.,0.,0.)');
    const ptOrigin2 = add('IFCCARTESIANPOINT', '(0.,0.)');
    const dirZ = add('IFCDIRECTION', '(0.,0.,1.)');
    const dirX = add('IFCDIRECTION', '(1.,0.,0.)');
    const dirY = add('IFCDIRECTION', '(0.,1.,0.)');
    const dirX2 = add('IFCDIRECTION', '(1.,0.)');
    const northRad = ((180 - facingDeg) * Math.PI) / 180;
    const dirTrueNorth = add('IFCDIRECTION', `(${stepReal(Math.sin(northRad), 6)},${stepReal(Math.cos(northRad), 6)})`);

    const worldAxis3 = add('IFCAXIS2PLACEMENT3D', `${ptOrigin3},${dirZ},${dirX}`);
    const axis2Origin = add('IFCAXIS2PLACEMENT2D', `${ptOrigin2},${dirX2}`);
    const geomCtx = add('IFCGEOMETRICREPRESENTATIONCONTEXT', `$,'Model',3,1.E-05,${worldAxis3},${dirTrueNorth}`);

    // Project, Site, Building
    const project = add('IFCPROJECT', `${guid('project')},${ownerHist},${encodeStepString(projectName)},${encodeStepString('Generert med ekte 3D-geometri og NS 3451-struktur')},$,${encodeStepString(projectName)},'Tidligfase / Forprosjekt',(${geomCtx}),${units}`);

    const sitePlace = add('IFCLOCALPLACEMENT', `$,${worldAxis3}`);
    const site = add('IFCSITE', `${guid('site')},${ownerHist},${encodeStepString(address)},${encodeStepString('Kartverket matrikkelteig ' + gnrBnr)},$,${sitePlace},$,${encodeStepString(address)},.ELEMENT.,${decimalToIfcDms(lat)},${decimalToIfcDms(lon)},${stepReal(elevationMoh, 2)},${encodeStepString(gnrBnr)},$`);

    const bldgPlace = add('IFCLOCALPLACEMENT', `${sitePlace},${worldAxis3}`);
    const building = add('IFCBUILDING', `${guid('building')},${ownerHist},${encodeStepString(projectName)},${encodeStepString('Leveranse: ' + deliveryLevel + ' | Kledning: ' + cladding)},$,${bldgPlace},$,${encodeStepString(projectName)},.ELEMENT.,0.,${stepReal(elevationMoh, 2)},$`);

    add('IFCRELAGGREGATES', `${guid('rel_proj_site')},${ownerHist},'ProjectToSite',$,${project},(${site})`);
    add('IFCRELAGGREGATES', `${guid('rel_site_bldg')},${ownerHist},'SiteToBuilding',$,${site},(${building})`);

    // NS 3451 Classification System
    const nsClassification = isIfc4
      ? add('IFCCLASSIFICATION', `${encodeStepString('Standard Norge')},'NS 3451:2022',$,${encodeStepString('NS 3451 Bygningsdelstabellen')},${encodeStepString('Norsk klassifikasjon av bygningsdeler')},'https://standard.no',$`)
      : add('IFCCLASSIFICATION', `${encodeStepString('Standard Norge')},'NS 3451:2022',$,${encodeStepString('NS 3451 Bygningsdelstabellen')}`);

    const classBuckets = {};
    const registerNs3451 = (code, elemRef) => {
      if (!classBuckets[code]) classBuckets[code] = [];
      classBuckets[code].push(elemRef);
    };

    // Materials
    const makeMaterial = (name, category) => isIfc4
      ? add('IFCMATERIAL', `${encodeStepString(name)},$,${encodeStepString(category)}`)
      : add('IFCMATERIAL', `${encodeStepString(name)}`);

    const matTimberExt = makeMaterial(`PEFC Konstruksjonstre + ${cladding}`, 'Wood');
    const matTimberInt = makeMaterial('Lindal Modulskillevegg REI30 / Rw 55dB', 'Wood');
    const matTimberSlab = makeMaterial('Lindal Bjelkelagskassett Tre/Isolasjon', 'Wood');
    const matConcrete = makeMaterial('Armert Betongsåle / Ringmur C30', 'Concrete');
    const matRoof = makeMaterial(`Takkonstruksjon (${roof})`, 'Roofing');
    const matGlass = makeMaterial('3-lags Energiglass U=0.80', 'Glass');
    const matDoor = makeMaterial('Isolert Ytterdør EI30 / U=0.90', 'Wood');

    const matBuckets = new Map();
    const bindMaterial = (matRef, elemRef) => {
      if (!matBuckets.has(matRef)) matBuckets.set(matRef, []);
      matBuckets.get(matRef).push(elemRef);
    };

    // Helpers for Placement, Geometry, PropertySets & Quantities
    const makeLocalPlacement = (parentPlace, x, y, z, refDir = dirX, axisDir = dirZ) => {
      const pt = add('IFCCARTESIANPOINT', `(${stepReal(x)},${stepReal(y)},${stepReal(z)})`);
      const ax = add('IFCAXIS2PLACEMENT3D', `${pt},${axisDir},${refDir}`);
      return add('IFCLOCALPLACEMENT', `${parentPlace},${ax}`);
    };

    const makeBoxProductShape = (xDim, yDim, zDepth) => {
      const prof = add('IFCRECTANGLEPROFILEDEF', `.AREA.,$,${axis2Origin},${stepReal(xDim)},${stepReal(yDim)}`);
      const solid = add('IFCEXTRUDEDAREASOLID', `${prof},${worldAxis3},${dirZ},${stepReal(zDepth)}`);
      const shapeRep = add('IFCSHAPEREPRESENTATION', `${geomCtx},'Body','SweptSolid',(${solid})`);
      return add('IFCPRODUCTDEFINITIONSHAPE', `$,$,(${shapeRep})`);
    };

    const makePrismRoofShape = (xSpan, ySpan, ridgeH, type) => {
      let pts2d;
      if (type === 'saltak') {
        const p1 = add('IFCCARTESIANPOINT', `(${stepReal(-ySpan / 2)},0.)`);
        const p2 = add('IFCCARTESIANPOINT', `(${stepReal(ySpan / 2)},0.)`);
        const p3 = add('IFCCARTESIANPOINT', `(0.,${stepReal(ridgeH)})`);
        pts2d = `(${p1},${p2},${p3},${p1})`;
      } else {
        const p1 = add('IFCCARTESIANPOINT', `(${stepReal(-ySpan / 2)},0.)`);
        const p2 = add('IFCCARTESIANPOINT', `(${stepReal(ySpan / 2)},0.)`);
        const p3 = add('IFCCARTESIANPOINT', `(${stepReal(ySpan / 2)},${stepReal(ridgeH)})`);
        const p4 = add('IFCCARTESIANPOINT', `(${stepReal(-ySpan / 2)},0.18)`);
        pts2d = `(${p1},${p2},${p3},${p4},${p1})`;
      }
      const poly = add('IFCPOLYLINE', pts2d);
      const prof = add('IFCARBITRARYCLOSEDPROFILEDEF', `.AREA.,'TakProfil',${poly}`);
      // Extrude along +X from x = -xSpan/2: Axis=(1,0,0), RefDirection=(0,1,0) => Local Y = (0,0,1) (+Z up)
      const startPt = add('IFCCARTESIANPOINT', `(${stepReal(-xSpan / 2)},0.,0.)`);
      const roofExtrudeAxis = add('IFCAXIS2PLACEMENT3D', `${startPt},${dirX},${dirY}`);
      const solid = add('IFCEXTRUDEDAREASOLID', `${prof},${roofExtrudeAxis},${dirZ},${stepReal(xSpan)}`);
      const shapeRep = add('IFCSHAPEREPRESENTATION', `${geomCtx},'Body','SweptSolid',(${solid})`);
      return add('IFCPRODUCTDEFINITIONSHAPE', `$,$,(${shapeRep})`);
    };

    const makePropVal = (name, typeWrap, rawVal) =>
      add('IFCPROPERTYSINGLEVALUE', `${encodeStepString(name)},$,${typeWrap}(${rawVal}),$`);

    const attachPset = (psetName, propsList, elemRefs) => {
      const pset = add('IFCPROPERTYSET', `${guid('pset_' + psetName)},${ownerHist},${encodeStepString(psetName)},$,(${propsList.join(',')})`);
      add('IFCRELDEFINESBYPROPERTIES', `${guid('rel_pset_' + psetName)},${ownerHist},$,$,(${elemRefs.join(',')}),${pset}`);
    };

    const attachQto = (qtoName, quantitiesList, elemRef) => {
      const qto = add('IFCELEMENTQUANTITY', `${guid('qto_' + qtoName)},${ownerHist},${encodeStepString(qtoName)},$,'NS 3420 / BaseQuantities',(${quantitiesList.join(',')})`);
      add('IFCRELDEFINESBYPROPERTIES', `${guid('rel_qto_' + qtoName)},${ownerHist},$,$,(${elemRef}),${qto}`);
    };

    const qLen = (name, val) => isIfc4
      ? add('IFCQUANTITYLENGTH', `${encodeStepString(name)},$,$,${stepReal(val)},$`)
      : add('IFCQUANTITYLENGTH', `${encodeStepString(name)},$,$,${stepReal(val)}`);
    const qArea = (name, val) => isIfc4
      ? add('IFCQUANTITYAREA', `${encodeStepString(name)},$,$,${stepReal(val)},$`)
      : add('IFCQUANTITYAREA', `${encodeStepString(name)},$,$,${stepReal(val)}`);
    const qVol = (name, val) => isIfc4
      ? add('IFCQUANTITYVOLUME', `${encodeStepString(name)},$,$,${stepReal(val)},$`)
      : add('IFCQUANTITYVOLUME', `${encodeStepString(name)},$,$,${stepReal(val)}`);

    // Building-level Lindal Specification Pset
    attachPset('Pset_LindalModulSpec', [
      makePropVal('Leveranseniva', 'IFCTEXT', encodeStepString(deliveryLevel)),
      makePropVal('Fasadekledning', 'IFCTEXT', encodeStepString(cladding)),
      makePropVal('ModulerPerEtasje', 'IFCINTEGER', String(modCount)),
      makePropVal('AntallEtasjer', 'IFCINTEGER', String(floors)),
      makePropVal('ModulBreddeM', 'IFCLENGTHMEASURE', stepReal(modWidth, 2)),
      makePropVal('ModulLengdeM', 'IFCLENGTHMEASURE', stepReal(modLen, 2)),
      makePropVal('Takform', 'IFCTEXT', encodeStepString(roof)),
      makePropVal('Produksjonssted', 'IFCTEXT', encodeStepString('Grenstøl, Tvedestrand (±1 mm CNC)'))
    ], [building]);

    const quantitiesSummary = [];
    const storeyRefs = [];

    // 1. Fundament-etasje / Grunnmur
    const fndStoreyPlace = makeLocalPlacement(bldgPlace, 0, 0, 0);
    const fndStorey = add('IFCBUILDINGSTOREY', `${guid('storey_0')},${ownerHist},${encodeStepString('00 Fundament / Grunnmur')},$,$,${fndStoreyPlace},$,${encodeStepString('Fundament og ringmur')},.ELEMENT.,0.`);
    storeyRefs.push(fndStorey);

    const fndPlace = makeLocalPlacement(fndStoreyPlace, 0, 0, 0);
    const fndShape = makeBoxProductShape(totalW + 0.30, totalL + 0.30, plinthH);
    const fndSlab = add('IFCSLAB', `${guid('slab_fnd')},${ownerHist},${encodeStepString('Betongsåle / Ringmur')},${encodeStepString('Fundament for modulmontasje')},'BASESLAB',${fndPlace},${fndShape},'FND-01',.BASESLAB.`);
    registerNs3451('216', fndSlab);
    bindMaterial(matConcrete, fndSlab);
    const fndArea = (totalW + 0.30) * (totalL + 0.30);
    const fndVol = fndArea * plinthH;
    attachPset('Pset_SlabCommon', [
      makePropVal('IsExternal', 'IFCBOOLEAN', '.T.'),
      makePropVal('LoadBearing', 'IFCBOOLEAN', '.T.'),
      makePropVal('Reference', 'IFCLABEL', encodeStepString('NS3451-216-Saale'))
    ], [fndSlab]);
    attachQto('Qto_SlabBaseQuantities', [
      qLen('Depth', plinthH),
      qArea('GrossArea', fndArea),
      qVol('NetVolume', fndVol)
    ], fndSlab);
    add('IFCRELCONTAINEDINSPATIALSTRUCTURE', `${guid('rel_cont_fnd')},${ownerHist},'FoundationElements',$,(${fndSlab}),${fndStorey}`);
    quantitiesSummary.push({
      id: 'FND-01', ifcClass: 'IfcSlab', ns3451: '216', storey: '00 Fundament',
      module: 'Grunnarbeid', name: 'Betongsåle / Ringmur', areaM2: +fndArea.toFixed(2), volumeM3: +fndVol.toFixed(2), isExternal: true, loadBearing: true
    });

    // Reusable Psets for standard walls/windows/doors
    const extWallsAll = [];
    const intWallsAll = [];
    const floorSlabsAll = [];
    const windowsAll = [];
    const doorsAll = [];

    // 2. Etasjer & Prefabrikkerte Moduler (IfcElementAssembly)
    for (let fl = 0; fl < floors; fl++) {
      const elev = +(plinthH + fl * floorH).toFixed(3);
      const stName = `${fl + 1}. Etasje`;
      const stPlace = makeLocalPlacement(bldgPlace, 0, 0, elev);
      const storey = add('IFCBUILDINGSTOREY', `${guid('storey_' + (fl + 1))},${ownerHist},${encodeStepString(stName)},$,$,${stPlace},$,${encodeStepString(stName)},.ELEMENT.,${stepReal(elev)}`);
      storeyRefs.push(storey);

      const storeyDirectElements = [];
      const storeySpaces = [];

      for (let m = 0; m < modCount; m++) {
        const modTag = `E${fl + 1}-M${m + 1}`;
        const modCenterX = -totalW / 2 + (m + 0.5) * modWidth;
        const modPlace = makeLocalPlacement(stPlace, modCenterX, 0, 0);

        const modAssembly = add('IFCELEMENTASSEMBLY', `${guid('asm_' + modTag)},${ownerHist},${encodeStepString('Lindal Rommodul ' + modTag)},${encodeStepString(deliveryLevel + ' produsert innendørs på Grenstøl')},'MODUL',${modPlace},$,${encodeStepString(modTag)},.FACTORY.,.USERDEFINED.`);
        storeyDirectElements.push(modAssembly);
        registerNs3451('290', modAssembly);

        const estWeightKg = Math.round(modWidth * modLen * 235);
        attachPset('Pset_LindalProduksjon', [
          makePropVal('ModulID', 'IFCLABEL', encodeStepString(modTag)),
          makePropVal('Etasje', 'IFCINTEGER', String(fl + 1)),
          makePropVal('BreddeM', 'IFCLENGTHMEASURE', stepReal(modWidth, 2)),
          makePropVal('LengdeM', 'IFCLENGTHMEASURE', stepReal(modLen, 2)),
          makePropVal('EstimertLoftevektKg', 'IFCREAL', stepReal(estWeightKg, 0)),
          makePropVal('KranmontasjeKlar', 'IFCBOOLEAN', modWidth <= 4.2 ? '.T.' : '.F.'),
          makePropVal('Fabrikk', 'IFCTEXT', encodeStepString('Lindal Modul AS, Grenstøl'))
        ], [modAssembly]);

        const modParts = [];

        // A. Gulvkassett / Bjelkelag i modulen
        const slabPlace = makeLocalPlacement(modPlace, 0, 0, 0);
        const slabShape = makeBoxProductShape(modWidth, modLen, slabT);
        const modSlab = add('IFCSLAB', `${guid('slab_' + modTag)},${ownerHist},${encodeStepString('Bjelkelagskassett ' + modTag)},$,'FLOOR',${slabPlace},${slabShape},${encodeStepString('SLB-' + modTag)},.FLOOR.`);
        modParts.push(modSlab);
        floorSlabsAll.push(modSlab);
        registerNs3451('251', modSlab);
        bindMaterial(matTimberSlab, modSlab);
        const sArea = modWidth * modLen;
        const sVol = sArea * slabT;
        attachQto('Qto_SlabBaseQuantities', [qLen('Depth', slabT), qArea('GrossArea', sArea), qVol('NetVolume', sVol)], modSlab);
        quantitiesSummary.push({
          id: `SLB-${modTag}`, ifcClass: 'IfcSlab', ns3451: '251', storey: stName,
          module: modTag, name: `Bjelkelagskassett ${modTag}`, areaM2: +sArea.toFixed(2), volumeM3: +sVol.toFixed(2), isExternal: false, loadBearing: true
        });

        // Hjelper for vegg i modul
        const createWall = (suffix, wName, cx, cy, wx, wy, isExt, nsCode) => {
          const wPlace = makeLocalPlacement(modPlace, cx, cy, slabT);
          const wShape = makeBoxProductShape(wx, wy, wallNetH);
          const wTag = `W-${modTag}-${suffix}`;
          const wallArgs = isIfc4
            ? `${guid('wall_' + wTag)},${ownerHist},${encodeStepString(wName)},$,$,${wPlace},${wShape},${encodeStepString(wTag)},.STANDARD.`
            : `${guid('wall_' + wTag)},${ownerHist},${encodeStepString(wName)},$,$,${wPlace},${wShape},${encodeStepString(wTag)}`;
          const wallEnt = add('IFCWALL', wallArgs);
          modParts.push(wallEnt);
          registerNs3451(nsCode, wallEnt);
          bindMaterial(isExt ? matTimberExt : matTimberInt, wallEnt);
          if (isExt) extWallsAll.push(wallEnt); else intWallsAll.push(wallEnt);
          const len = Math.max(wx, wy);
          const thk = Math.min(wx, wy);
          const area = len * wallNetH;
          const vol = area * thk;
          attachQto('Qto_WallBaseQuantities', [
            qLen('Length', len), qLen('Width', thk), qLen('Height', wallNetH),
            qArea('GrossSideArea', area), qVol('NetVolume', vol)
          ], wallEnt);
          quantitiesSummary.push({
            id: wTag, ifcClass: 'IfcWall', ns3451: nsCode, storey: stName,
            module: modTag, name: wName, areaM2: +area.toFixed(2), volumeM3: +vol.toFixed(2), isExternal: isExt, loadBearing: true
          });
        };

        // Sør- og Nord-yttervegg for modulen
        createWall('S', `Yttervegg Sør ${modTag}`, 0, (modLen - wallT) / 2, modWidth, wallT, true, '231');
        createWall('N', `Yttervegg Nord ${modTag}`, 0, -(modLen - wallT) / 2, modWidth, wallT, true, '231');

        // Vest-vegg (yttervegg på første modul, modulskillevegg på øvrige)
        if (m === 0) {
          createWall('V', `Yttervegg Vest ${modTag}`, -(modWidth - wallT) / 2, 0, wallT, modLen - 2 * wallT, true, '231');
        } else {
          createWall('SKJ', `Modulskillevegg ${modTag}`, -(modWidth - 0.16) / 2, 0, 0.16, modLen - 2 * wallT, false, '241');
        }

        // Øst-yttervegg på siste modul
        if (m === modCount - 1) {
          createWall('O', `Yttervegg Øst ${modTag}`, (modWidth - wallT) / 2, 0, wallT, modLen - 2 * wallT, true, '231');
        }

        // Panoramavindu på sørfasade per modul
        const winW = +(modWidth * 0.52).toFixed(2);
        const winH = 1.50;
        const winPlace = makeLocalPlacement(modPlace, 0, modLen / 2 - 0.08, slabT + 0.80);
        const winShape = makeBoxProductShape(winW, 0.12, winH);
        const winTag = `WIN-${modTag}-S`;
        const winArgs = isIfc4
          ? `${guid('win_' + winTag)},${ownerHist},${encodeStepString('Vindu Sør ' + modTag)},$,$,${winPlace},${winShape},${encodeStepString(winTag)},${stepReal(winH, 2)},${stepReal(winW, 2)},.WINDOW.,.SINGLE_PANEL.,$`
          : `${guid('win_' + winTag)},${ownerHist},${encodeStepString('Vindu Sør ' + modTag)},$,$,${winPlace},${winShape},${encodeStepString(winTag)},${stepReal(winH, 2)},${stepReal(winW, 2)}`;
        const winEnt = add('IFCWINDOW', winArgs);
        modParts.push(winEnt);
        windowsAll.push(winEnt);
        registerNs3451('234', winEnt);
        bindMaterial(matGlass, winEnt);
        quantitiesSummary.push({
          id: winTag, ifcClass: 'IfcWindow', ns3451: '234', storey: stName,
          module: modTag, name: `Vindu Sør ${modTag}`, areaM2: +(winW * winH).toFixed(2), volumeM3: +(winW * winH * 0.12).toFixed(3), isExternal: true, loadBearing: false
        });

        // Hovedinngangsdør på første modul i 1. etasje
        if (fl === 0 && m === 0) {
          const doorW = 1.00;
          const doorH = 2.10;
          const doorPlace = makeLocalPlacement(modPlace, -modWidth / 2 + 0.08, 0, slabT);
          const doorShape = makeBoxProductShape(0.10, doorW, doorH);
          const doorArgs = isIfc4
            ? `${guid('door_main')},${ownerHist},${encodeStepString('Hovedinngangsdør EI30')},$,$,${doorPlace},${doorShape},'DOOR-01',${stepReal(doorH, 2)},${stepReal(doorW, 2)},.DOOR.,.SINGLE_SWING_LEFT.,$`
            : `${guid('door_main')},${ownerHist},${encodeStepString('Hovedinngangsdør EI30')},$,$,${doorPlace},${doorShape},'DOOR-01',${stepReal(doorH, 2)},${stepReal(doorW, 2)}`;
          const doorEnt = add('IFCDOOR', doorArgs);
          modParts.push(doorEnt);
          doorsAll.push(doorEnt);
          registerNs3451('234', doorEnt);
          bindMaterial(matDoor, doorEnt);
          quantitiesSummary.push({
            id: 'DOOR-01', ifcClass: 'IfcDoor', ns3451: '234', storey: stName,
            module: modTag, name: 'Hovedinngangsdør EI30', areaM2: +(doorW * doorH).toFixed(2), volumeM3: +(doorW * doorH * 0.10).toFixed(3), isExternal: true, loadBearing: false
          });
        }

        add('IFCRELAGGREGATES', `${guid('rel_asm_' + modTag)},${ownerHist},${encodeStepString('ModulDeler_' + modTag)},$,${modAssembly},(${modParts.join(',')})`);
      }

      // Valgfrie rom (IfcSpace) fra Studio-romprogrammet på aktuell etasje
      const flRooms = rooms.filter(r => Number(r.floor || 1) === fl + 1);
      if (flRooms.length > 0) {
        const totalRoomArea = flRooms.reduce((s, r) => s + Math.max(1, Number(r.area) || 10), 0);
        let curY = -totalL / 2 + wallT;
        const innerW = Math.max(1, totalW - 2 * wallT);
        const innerL = Math.max(1, totalL - 2 * wallT);
        flRooms.forEach((rm, idx) => {
          const share = Math.max(1, Number(rm.area) || 10) / totalRoomArea;
          const segL = innerL * share;
          const spPlace = makeLocalPlacement(stPlace, 0, curY + segL / 2, slabT);
          const spShape = makeBoxProductShape(innerW, Math.max(0.5, segL - 0.08), wallNetH);
          const spName = String(rm.name || `Rom ${idx + 1}`);
          const spArgs = isIfc4
            ? `${guid('space_' + fl + '_' + idx)},${ownerHist},${encodeStepString('R' + (fl + 1) + '0' + (idx + 1))},$,$,${spPlace},${spShape},${encodeStepString(spName)},.ELEMENT.,.INTERNAL.,${stepReal(elev + slabT)}`
            : `${guid('space_' + fl + '_' + idx)},${ownerHist},${encodeStepString('R' + (fl + 1) + '0' + (idx + 1))},$,$,${spPlace},${spShape},${encodeStepString(spName)},.ELEMENT.,.INTERNAL.,${stepReal(elev + slabT)}`;
          const spEnt = add('IFCSPACE', spArgs);
          storeySpaces.push(spEnt);
          registerNs3451('200', spEnt);
          curY += segL;
        });
      }

      // 3. Yttertak på øverste etasje
      if (fl === floors - 1) {
        const roofZ = floorH;
        const roofPlace = makeLocalPlacement(stPlace, 0, 0, roofZ);
        let roofShape, roofPredef, roofH, roofGrossArea, roofVol;
        const overhang = roof === 'flatt' ? 0.30 : 0.70;
        const rx = totalW + overhang;
        const ry = totalL + overhang;
        if (roof === 'saltak') {
          roofH = +((ry / 2) * Math.tan(27 * Math.PI / 180)).toFixed(3);
          roofShape = makePrismRoofShape(rx, ry, roofH, 'saltak');
          roofPredef = '.GABLE_ROOF.';
          const slopeLen = Math.hypot(ry / 2, roofH);
          roofGrossArea = 2 * rx * slopeLen;
          roofVol = 0.5 * ry * roofH * rx;
        } else if (roof === 'pulttak') {
          roofH = +(ry * Math.tan(9 * Math.PI / 180)).toFixed(3);
          roofShape = makePrismRoofShape(rx, ry, roofH, 'pulttak');
          roofPredef = '.SHED_ROOF.';
          roofGrossArea = rx * Math.hypot(ry, roofH);
          roofVol = 0.5 * ry * (roofH + 0.18) * rx;
        } else {
          roofH = 0.42;
          roofShape = makeBoxProductShape(rx, ry, roofH);
          roofPredef = '.FLAT_ROOF.';
          roofGrossArea = rx * ry;
          roofVol = roofGrossArea * roofH;
        }
        const roofEnt = add('IFCROOF', `${guid('roof_main')},${ownerHist},${encodeStepString('Yttertak (' + roof + ')')},${encodeStepString('Prefabrikkert takkonstruksjon')},$,${roofPlace},${roofShape},'ROOF-01',${roofPredef}`);
        storeyDirectElements.push(roofEnt);
        registerNs3451('261', roofEnt);
        bindMaterial(matRoof, roofEnt);
        attachPset('Pset_RoofCommon', [
          makePropVal('IsExternal', 'IFCBOOLEAN', '.T.'),
          makePropVal('ThermalTransmittance', 'IFCREAL', '0.13'),
          makePropVal('Reference', 'IFCLABEL', encodeStepString('NS3451-261-' + roof))
        ], [roofEnt]);
        attachQto('Qto_RoofBaseQuantities', [
          qArea('GrossArea', roofGrossArea),
          qVol('NetVolume', roofVol)
        ], roofEnt);
        quantitiesSummary.push({
          id: 'ROOF-01', ifcClass: 'IfcRoof', ns3451: '261', storey: stName,
          module: 'Takpakke', name: `Yttertak (${roof})`, areaM2: +roofGrossArea.toFixed(2), volumeM3: +roofVol.toFixed(2), isExternal: true, loadBearing: true
        });
      }

      if (storeyDirectElements.length > 0) {
        add('IFCRELCONTAINEDINSPATIALSTRUCTURE', `${guid('rel_cont_st_' + fl)},${ownerHist},${encodeStepString('StoreyElements_' + (fl + 1))},$,(${storeyDirectElements.join(',')}),${storey}`);
      }
      if (storeySpaces.length > 0) {
        add('IFCRELAGGREGATES', `${guid('rel_spaces_st_' + fl)},${ownerHist},${encodeStepString('StoreySpaces_' + (fl + 1))},$,${storey},(${storeySpaces.join(',')})`);
      }
    }

    add('IFCRELAGGREGATES', `${guid('rel_bldg_storeys')},${ownerHist},'BuildingStoreys',$,${building},(${storeyRefs.join(',')})`);

    // Attach Common PropertySets in batches
    if (extWallsAll.length) {
      attachPset('Pset_WallCommon', [
        makePropVal('IsExternal', 'IFCBOOLEAN', '.T.'),
        makePropVal('LoadBearing', 'IFCBOOLEAN', '.T.'),
        makePropVal('ThermalTransmittance', 'IFCREAL', '0.16'),
        makePropVal('FireRating', 'IFCLABEL', encodeStepString('REI 30')),
        makePropVal('Reference', 'IFCLABEL', encodeStepString('NS3451-231-LindalYttervegg'))
      ], extWallsAll);
    }
    if (intWallsAll.length) {
      attachPset('Pset_WallCommon', [
        makePropVal('IsExternal', 'IFCBOOLEAN', '.F.'),
        makePropVal('LoadBearing', 'IFCBOOLEAN', '.T.'),
        makePropVal('FireRating', 'IFCLABEL', encodeStepString('REI 30')),
        makePropVal('AcousticRating', 'IFCLABEL', encodeStepString('Rw 55 dB')),
        makePropVal('Reference', 'IFCLABEL', encodeStepString('NS3451-241-Modulskille'))
      ], intWallsAll);
    }
    if (floorSlabsAll.length) {
      attachPset('Pset_SlabCommon', [
        makePropVal('IsExternal', 'IFCBOOLEAN', '.F.'),
        makePropVal('LoadBearing', 'IFCBOOLEAN', '.T.'),
        makePropVal('AcousticRating', 'IFCLABEL', encodeStepString('Ln,w 53 dB')),
        makePropVal('Reference', 'IFCLABEL', encodeStepString('NS3451-251-Bjelkelag'))
      ], floorSlabsAll);
    }
    if (windowsAll.length) {
      attachPset('Pset_WindowCommon', [
        makePropVal('IsExternal', 'IFCBOOLEAN', '.T.'),
        makePropVal('ThermalTransmittance', 'IFCREAL', '0.80'),
        makePropVal('Reference', 'IFCLABEL', encodeStepString('NS3451-234-3LagsVindu'))
      ], windowsAll);
    }
    if (doorsAll.length) {
      attachPset('Pset_DoorCommon', [
        makePropVal('IsExternal', 'IFCBOOLEAN', '.T.'),
        makePropVal('FireRating', 'IFCLABEL', encodeStepString('EI 30')),
        makePropVal('ThermalTransmittance', 'IFCREAL', '0.90'),
        makePropVal('Reference', 'IFCLABEL', encodeStepString('NS3451-234-Ytterdor'))
      ], doorsAll);
    }

    // Attach Material Associations
    for (const [matRef, elems] of matBuckets.entries()) {
      add('IFCRELASSOCIATESMATERIAL', `${guid('rel_mat_' + matRef)},${ownerHist},$,$,(${elems.join(',')}),${matRef}`);
    }

    // Attach NS 3451 Classification References
    for (const code of Object.keys(classBuckets)) {
      const entry = NS3451_CATALOG[code] || { code, name: 'Bygningsdel ' + code };
      const cref = isIfc4
        ? add('IFCCLASSIFICATIONREFERENCE', `$,${encodeStepString(entry.code)},${encodeStepString(entry.name)},${nsClassification},$,$`)
        : add('IFCCLASSIFICATIONREFERENCE', `$,${encodeStepString(entry.code)},${encodeStepString(entry.name)},${nsClassification}`);
      add('IFCRELASSOCIATESCLASSIFICATION', `${guid('rel_cls_' + code)},${ownerHist},${encodeStepString('NS 3451 ' + entry.code)},$,(${classBuckets[code].join(',')}),${cref}`);
    }

    const mvd = isIfc4 ? 'ViewDefinition [ReferenceView_V1.2]' : 'ViewDefinition [CoordinationView_V2.0]';
    const safeFile = projectName.replace(/[^A-Za-z0-9_-]+/g, '_') || 'LindalModul';
    const ifcContent = [
      'ISO-10303-21;',
      'HEADER;',
      `FILE_DESCRIPTION(('${mvd}'),'2;1');`,
      `FILE_NAME(${encodeStepString(safeFile + '.ifc')},'${isoNow}',(${encodeStepString('Lindal Modul Arkitekter')}),(${encodeStepString('Lindal Modul AS')}),'Lindal Modul AI BIM Engine 2026.2','Lindal Modul BIM Studio','');`,
      `FILE_SCHEMA(('${schema}'));`,
      'ENDSEC;',
      'DATA;',
      ...lines,
      'ENDSEC;',
      'END-ISO-10303-21;'
    ].join('\n');

    return {
      ifcContent,
      schema,
      fileName: `${safeFile}_${schema.toLowerCase()}.ifc`,
      quantities: quantitiesSummary
    };
  }

  /* ---------- 4. ISO-10303-21 STEP Parser ---------- */
  function splitTopLevelStepArgs(argStr) {
    const out = [];
    let cur = '';
    let depth = 0;
    let inStr = false;
    for (let i = 0; i < argStr.length; i++) {
      const ch = argStr[i];
      if (ch === "'") {
        cur += ch;
        if (inStr && argStr[i + 1] === "'") {
          cur += "'";
          i++;
        } else {
          inStr = !inStr;
        }
        continue;
      }
      if (!inStr) {
        if (ch === '(') depth++;
        else if (ch === ')') depth = Math.max(0, depth - 1);
        else if (ch === ',' && depth === 0) {
          out.push(cur.trim());
          cur = '';
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim() !== '' || argStr.endsWith(',')) {
      out.push(cur.trim());
    }
    return out;
  }

  function parseIFC(ifcText) {
    const raw = String(ifcText ?? '');
    if (!raw.includes('ISO-10303-21') || !raw.includes('DATA;')) {
      return { validStep: false, error: 'Filen mangler ISO-10303-21 / DATA-seksjon og er ikke en gyldig STEP IFC-fil.', entities: new Map() };
    }

    const schemaMatch = raw.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i);
    const schema = schemaMatch ? schemaMatch[1].toUpperCase() : 'IFC2X3';
    const fileNameMatch = raw.match(/FILE_NAME\s*\(([\s\S]*?)\)\s*;/i);
    let originatingSystem = 'Ukjent CAD/BIM-system';
    let headerFileName = 'modell.ifc';
    if (fileNameMatch) {
      const fArgs = splitTopLevelStepArgs(fileNameMatch[1]);
      if (fArgs[0]) headerFileName = decodeStepString(fArgs[0]);
      if (fArgs[5]) originatingSystem = decodeStepString(fArgs[5]);
      else if (fArgs[4]) originatingSystem = decodeStepString(fArgs[4]);
    }

    const dataIdx = raw.indexOf('DATA;');
    const endSecIdx = raw.indexOf('ENDSEC;', dataIdx);
    if (endSecIdx === -1) {
      return { validStep: false, error: 'Avkuttet IFC-fil: mangler avsluttende ENDSEC; etter DATA-seksjonen.', entities: new Map() };
    }

    const dataBody = raw.slice(dataIdx + 5, endSecIdx);
    const entities = new Map();
    let maxId = 0;

    // Parse statements safely respecting single-quoted strings
    let stmt = '';
    let inQuote = false;
    for (let i = 0; i < dataBody.length; i++) {
      const ch = dataBody[i];
      if (ch === "'") {
        stmt += ch;
        if (inQuote && dataBody[i + 1] === "'") {
          stmt += "'";
          i++;
        } else {
          inQuote = !inQuote;
        }
        continue;
      }
      if (!inQuote && ch === ';') {
        const trimmed = stmt.trim();
        stmt = '';
        if (!trimmed) continue;
        const m = trimmed.match(/^#(\d+)\s*=\s*([A-Z0-9_]+)\s*\(([\s\S]*)\)$/i);
        if (m) {
          const id = Number(m[1]);
          const type = m[2].toUpperCase();
          const argsStr = m[3];
          const args = splitTopLevelStepArgs(argsStr);
          if (id > maxId) maxId = id;
          entities.set(id, { id, type, args, rawArgs: argsStr });
        }
      } else {
        stmt += ch;
      }
    }

    return {
      validStep: entities.size > 0,
      error: entities.size === 0 ? 'Ingen gyldige IFC-entiteter funnet i DATA-seksjonen.' : null,
      schema,
      headerFileName,
      originatingSystem,
      maxId,
      entities
    };
  }

  /* ---------- 5. 7-Punkts BIM-Kvalitetskontrollør (Audit) ---------- */
  const PHYSICAL_ELEMENT_TYPES = new Set([
    'IFCWALL', 'IFCWALLSTANDARDCASE', 'IFCSLAB', 'IFCROOF', 'IFCWINDOW', 'IFCDOOR',
    'IFCCOLUMN', 'IFCBEAM', 'IFCSTAIR', 'IFCRAILING', 'IFCMEMBER', 'IFCPLATE',
    'IFCFOOTING', 'IFCCURTAINWALL', 'IFCBUILDINGELEMENTPROXY', 'IFCELEMENTASSEMBLY'
  ]);

  const ROOTED_WITH_GUID = new Set([
    ...PHYSICAL_ELEMENT_TYPES,
    'IFCPROJECT', 'IFCSITE', 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCSPACE',
    'IFCPROPERTYSET', 'IFCELEMENTQUANTITY', 'IFCRELAGGREGATES',
    'IFCRELCONTAINEDINSPATIALSTRUCTURE', 'IFCRELDEFINESBYPROPERTIES',
    'IFCRELASSOCIATESMATERIAL', 'IFCRELASSOCIATESCLASSIFICATION'
  ]);

  function extractRefIds(str) {
    const ids = [];
    const re = /#(\d+)/g;
    let m;
    while ((m = re.exec(String(str || ''))) !== null) {
      ids.push(Number(m[1]));
    }
    return ids;
  }

  function auditIFC(ifcOrParsed) {
    const parsed = typeof ifcOrParsed === 'string' ? parseIFC(ifcOrParsed) : ifcOrParsed;
    if (!parsed || !parsed.validStep) {
      return {
        valid: false,
        error: parsed?.error || 'Ugyldig IFC-fil',
        score: 0,
        grade: 'Ugyldig',
        counts: {},
        issues: [{ severity: 'critical', code: 'INVALID_STEP', title: 'Ugyldig IFC STEP-struktur', detail: parsed?.error || 'Kunne ikke lese IFC.' }],
        strengths: []
      };
    }

    const counts = {
      totalEntities: parsed.entities.size,
      physicalElements: 0,
      proxies: 0,
      walls: 0,
      slabs: 0,
      roofs: 0,
      windows: 0,
      doors: 0,
      assemblies: 0,
      spaces: 0,
      storeys: 0,
      psets: 0,
      quantities: 0,
      classifications: 0,
      materials: 0,
      invalidGuids: 0,
      missingGeometry: 0,
      orphanElements: 0,
      duplicateMaterials: 0,
      maxCoordDistanceM: 0
    };

    const proxyItems = [];
    const invalidGuidIds = [];
    const missingGeomIds = [];
    const physicalIds = [];
    const containedOrAggregated = new Set();
    const classifiedElements = new Set();
    const psetByElement = new Map();
    const qtoByElement = new Set();
    const materialNames = new Map();
    let ownerHistoryMissingTimestamp = false;

    for (const [id, ent] of parsed.entities.entries()) {
      const t = ent.type;

      if (ROOTED_WITH_GUID.has(t) && ent.args[0]) {
        const g = decodeStepString(ent.args[0]);
        if (!isValidIfcGuid(g)) {
          counts.invalidGuids++;
          invalidGuidIds.push(`#${id}`);
        }
      }

      if (t === 'IFCOWNERHISTORY') {
        if (!ent.args[7] || ent.args[7] === '$') ownerHistoryMissingTimestamp = true;
      } else if (t === 'IFCBUILDINGSTOREY') {
        counts.storeys++;
      } else if (t === 'IFCSPACE') {
        counts.spaces++;
      } else if (t === 'IFCPROPERTYSET') {
        counts.psets++;
      } else if (t === 'IFCELEMENTQUANTITY') {
        counts.quantities++;
      } else if (t === 'IFCCLASSIFICATIONREFERENCE') {
        counts.classifications++;
      } else if (t === 'IFCMATERIAL') {
        counts.materials++;
        const mName = decodeStepString(ent.args[0] || '').toLowerCase().trim();
        materialNames.set(mName, (materialNames.get(mName) || 0) + 1);
      } else if (t === 'IFCCARTESIANPOINT' && ent.args[0]) {
        const nums = ent.args[0].replace(/[()]/g, '').split(',').map(Number).filter(Number.isFinite);
        if (nums.length >= 2) {
          const dist = Math.hypot(nums[0], nums[1], nums[2] || 0);
          if (dist > counts.maxCoordDistanceM) counts.maxCoordDistanceM = Math.round(dist);
        }
      } else if (t === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') {
        extractRefIds(ent.args[4]).forEach(eid => containedOrAggregated.add(eid));
      } else if (t === 'IFCRELAGGREGATES') {
        extractRefIds(ent.args[5]).forEach(eid => containedOrAggregated.add(eid));
      } else if (t === 'IFCRELASSOCIATESCLASSIFICATION') {
        extractRefIds(ent.args[4]).forEach(eid => classifiedElements.add(eid));
      } else if (t === 'IFCRELDEFINESBYPROPERTIES') {
        const propRefId = extractRefIds(ent.args[5])[0];
        const propEnt = parsed.entities.get(propRefId);
        const relTargets = extractRefIds(ent.args[4]);
        if (propEnt) {
          if (propEnt.type === 'IFCELEMENTQUANTITY') {
            relTargets.forEach(eid => qtoByElement.add(eid));
          } else if (propEnt.type === 'IFCPROPERTYSET') {
            const pName = decodeStepString(propEnt.args[2] || '');
            relTargets.forEach(eid => {
              if (!psetByElement.has(eid)) psetByElement.set(eid, []);
              psetByElement.get(eid).push(pName);
            });
          }
        }
      }

      if (PHYSICAL_ELEMENT_TYPES.has(t)) {
        counts.physicalElements++;
        physicalIds.push(id);
        const elemName = decodeStepString(ent.args[2] || '');
        if (t === 'IFCBUILDINGELEMENTPROXY') {
          counts.proxies++;
          proxyItems.push({ id: `#${id}`, name: elemName || 'Uten navn' });
        } else if (t === 'IFCWALL' || t === 'IFCWALLSTANDARDCASE') counts.walls++;
        else if (t === 'IFCSLAB') counts.slabs++;
        else if (t === 'IFCROOF') counts.roofs++;
        else if (t === 'IFCWINDOW') counts.windows++;
        else if (t === 'IFCDOOR') counts.doors++;
        else if (t === 'IFCELEMENTASSEMBLY') counts.assemblies++;

        // Geometry check (assemblies are logical containers, physical parts need Representation in arg 6)
        if (t !== 'IFCELEMENTASSEMBLY' && (!ent.args[6] || ent.args[6] === '$')) {
          counts.missingGeometry++;
          missingGeomIds.push(`#${id}`);
        }
      }
    }

    for (const [, cnt] of materialNames.entries()) {
      if (cnt > 1) counts.duplicateMaterials += (cnt - 1);
    }

    for (const eid of physicalIds) {
      if (!containedOrAggregated.has(eid)) counts.orphanElements++;
    }

    // Check dangling #references
    let danglingRefs = 0;
    for (const [, ent] of parsed.entities.entries()) {
      const refs = extractRefIds(ent.rawArgs);
      for (const r of refs) {
        if (!parsed.entities.has(r)) danglingRefs++;
      }
    }
    counts.danglingRefs = danglingRefs;

    // Score calculation (100 points across 7 architectural/factory criteria)
    let score = 100;
    const issues = [];
    const strengths = [];

    // 1. Schema, GUIDs & STEP integrity (20p)
    if (counts.invalidGuids > 0 || ownerHistoryMissingTimestamp || danglingRefs > 0) {
      const pen = Math.min(20, counts.invalidGuids * 4 + (ownerHistoryMissingTimestamp ? 6 : 0) + danglingRefs * 5);
      score -= pen;
      issues.push({
        severity: 'critical',
        code: 'SCHEMA_GUID',
        title: `Skjema- og GUID-feil (${counts.invalidGuids} ugyldige GUID-er${ownerHistoryMissingTimestamp ? ', manglende tidsstempel i IfcOwnerHistory' : ''})`,
        detail: `IFC krever 22-tegns komprimert Base64 GlobalId (0-9A-Za-z_$). Archicad, Solibri og Revit avviser 36-tegns UUID-er (${invalidGuidIds.slice(0, 3).join(', ')}).`
      });
    } else {
      strengths.push('100 % gyldige 22-tegns IFC GlobalId-er og feilfri STEP-referansestruktur.');
    }

    // 2. Proxy ratio vs real BIM classes (22p)
    if (counts.proxies > 0) {
      const ratio = counts.proxies / Math.max(1, counts.physicalElements);
      const pen = Math.min(22, Math.max(8, Math.round(ratio * 26)));
      score -= pen;
      issues.push({
        severity: 'high',
        code: 'PROXY_ELEMENTS',
        title: `${counts.proxies} av ${counts.physicalElements} objekter er uklassifiserte IfcBuildingElementProxy`,
        detail: `Tegneprogrammet eksporterte bygningsdeler (${proxyItems.slice(0, 4).map(p => `${p.id} "${p.name}"`).join(', ')}) som «dumme bokser» uten fagklasse (IfcWall, IfcSlab, IfcRoof, IfcWindow).`
      });
    } else if (counts.physicalElements > 0) {
      strengths.push(`Null IfcBuildingElementProxy — alle ${counts.physicalElements} bygningsdeler har ekte BIM-fagklasser.`);
    }

    // 3. 3D Solid Geometry presence (16p)
    if (counts.missingGeometry > 0 || counts.physicalElements === 0) {
      score -= 16;
      issues.push({
        severity: 'critical',
        code: 'MISSING_GEOMETRY',
        title: `${counts.missingGeometry || 1} bygningsdeler mangler 3D-geometri (Representation = $)`,
        detail: `Elementer uten SweptSolid/Brep-geometri (${missingGeomIds.slice(0, 4).join(', ')}) vises som helt tom skjerm i Archicad, Revit og Solibri.`
      });
    } else {
      strengths.push('Alle fysiske bygningsdeler har ekte 3D-volumgeometri.');
    }

    // 4. Storey structure & spatial containment (12p)
    if (counts.storeys === 0 || counts.orphanElements > 0) {
      score -= Math.min(12, (counts.storeys === 0 ? 12 : 0) + counts.orphanElements * 3);
      issues.push({
        severity: 'medium',
        code: 'STOREY_ORPHANS',
        title: counts.storeys === 0 ? 'Mangler IfcBuildingStorey (etasjeinndeling)' : `${counts.orphanElements} bygningsdeler mangler etasjetilknytning`,
        detail: 'Fritthengende objekter uten IfcRelContainedInSpatialStructure eller modul-aggregering havner feil i etasjelisten hos rådgivere.'
      });
    } else {
      strengths.push(`Ryddig etasjehierarki (${counts.storeys} etasjer) uten fritthengende elementer.`);
    }

    // 5. Common PropertySets (Pset_*Common: IsExternal / LoadBearing) (12p)
    const leafElements = physicalIds.filter(id => parsed.entities.get(id)?.type !== 'IFCELEMENTASSEMBLY');
    const withCommonPset = leafElements.filter(id => (psetByElement.get(id) || []).some(n => /^Pset_.*Common$/i.test(n)));
    if (leafElements.length > 0 && withCommonPset.length < leafElements.length * 0.6) {
      score -= 12;
      issues.push({
        severity: 'medium',
        code: 'MISSING_PSET_COMMON',
        title: `Mangler standard Pset_*Common på ${leafElements.length - withCommonPset.length} av ${leafElements.length} bygningsdeler`,
        detail: 'Uten IsExternal og LoadBearing kan ikke energiberegning (TEK17), RIB eller elementproduksjon skille yttervegg fra innervegg automatisk.'
      });
    } else if (leafElements.length > 0) {
      strengths.push('Standard Pset_*Common (IsExternal, LoadBearing, U-verdi/Brann) er på plass.');
    }

    // 6. Norwegian NS 3451 classification (10p)
    if (leafElements.length > 0 && classifiedElements.size < leafElements.length * 0.5) {
      score -= 10;
      issues.push({
        severity: 'medium',
        code: 'MISSING_NS3451',
        title: 'Mangler norsk NS 3451 bygningsdelsklassifisering',
        detail: 'Kalkyle, anbud og SIMBA/Statsbygg-kontroll forventer NS 3451-koder (216 såle, 231 yttervegg, 234 vindu/dør, 241 innervegg, 251 dekke, 261 yttertak).'
      });
    } else if (leafElements.length > 0) {
      strengths.push(`Klassifisert etter norsk NS 3451 Bygningsdelstabell (${counts.classifications} grupper).`);
    }

    // 7. Quantities (Qto), Coordinate Origin & Duplicate Materials (8p)
    let miscPen = 0;
    if (counts.maxCoordDistanceM > 2000) {
      miscPen += 4;
      issues.push({
        severity: 'medium',
        code: 'FAR_FROM_ORIGIN',
        title: `Modellen ligger ${counts.maxCoordDistanceM.toLocaleString('nb-NO')} m fra lokalt nullpunkt (0,0,0)`,
        detail: 'Direkte eksport i UTM/NTM-koordinater gir avrundingsfeil («flimrende 3D-flater») og gjør at modellen forsvinner ved import i andre tegneprogram.'
      });
    }
    if (leafElements.length > 0 && qtoByElement.size === 0) {
      miscPen += 3;
      issues.push({
        severity: 'low',
        code: 'MISSING_QTO',
        title: 'Mangler eksport av mengdefelter (IfcElementQuantity / Qto_*)',
        detail: 'Uten ferdigberegnede netto/brutto arealer og volumer må kalkulatør måle manuelt i Solibri.'
      });
    }
    if (counts.duplicateMaterials > 0) {
      miscPen += 2;
      issues.push({
        severity: 'low',
        code: 'DUPLICATE_MATERIALS',
        title: `${counts.duplicateMaterials} dupliserte IfcMaterial-definisjoner`,
        detail: 'Uryddig materialbibliotek fra tegneprogrammet skaper støy i materialuttak og 3D-visning.'
      });
    }
    score -= Math.min(8, miscPen);
    if (miscPen === 0 && leafElements.length > 0) {
      strengths.push('Lokalt nullpunkt nær (0,0,0), rene materialer og ferdige Qto-mengder.');
    }

    score = Math.max(5, Math.min(100, Math.round(score)));
    const grade = score >= 90 ? 'Produksjonsklar BIM (A)' : score >= 75 ? 'Godkjent med merknad (B)' : score >= 50 ? 'Trenger opprydding (C)' : 'Rå CAD-eksport med feil (D)';

    return {
      valid: true,
      schema: parsed.schema,
      headerFileName: parsed.headerFileName,
      originatingSystem: parsed.originatingSystem,
      score,
      grade,
      counts,
      proxyItems,
      issues,
      strengths
    };
  }

  /* ---------- 6. AI / Regelbasert IFC-Eksportvask (enhanceIFC) ---------- */
  function classifyProxyHeuristic(name, desc, objType) {
    const text = `${name} ${desc} ${objType}`.toLowerCase();
    if (/tak|roof|saltak|pulttak|sperre|møne|mone|gesims/.test(text)) {
      const predef = /pult/.test(text) ? '.SHED_ROOF.' : /flatt/.test(text) ? '.FLAT_ROOF.' : '.GABLE_ROOF.';
      return { ifcType: 'IFCROOF', ns3451: '261', isExternal: true, loadBearing: true, predef };
    }
    if (/såle|saale|fundament|ringmur|grunnmur|footing|plate på mark/.test(text)) {
      return { ifcType: 'IFCSLAB', ns3451: '216', isExternal: true, loadBearing: true, predef: '.BASESLAB.' };
    }
    if (/dekke|gulv|etasjeskille|bjelkelag|slab|kassett|balkong/.test(text)) {
      return { ifcType: 'IFCSLAB', ns3451: '251', isExternal: false, loadBearing: true, predef: '.FLOOR.' };
    }
    if (/vindu|window|glassfelt|takvindu/.test(text)) {
      return { ifcType: 'IFCWINDOW', ns3451: '234', isExternal: true, loadBearing: false, h: 1.4, w: 1.2 };
    }
    if (/dør|dor|door|port|skyvedør|inngang/.test(text)) {
      return { ifcType: 'IFCDOOR', ns3451: '234', isExternal: !/inner|bad|sov/.test(text), loadBearing: false, h: 2.1, w: 1.0 };
    }
    if (/søyle|soyle|stolpe|column/.test(text)) {
      return { ifcType: 'IFCCOLUMN', ns3451: '222', isExternal: false, loadBearing: true };
    }
    if (/bjelke|drager|limtre|beam/.test(text)) {
      return { ifcType: 'IFCBEAM', ns3451: '223', isExternal: false, loadBearing: true };
    }
    if (/innervegg|skillevegg|modulskille|lettvegg|badvegg/.test(text)) {
      const lb = /bærende|baerende|modulskille/.test(text);
      return { ifcType: 'IFCWALL', ns3451: lb ? '241' : '242', isExternal: false, loadBearing: lb };
    }
    // Default for architectural wall/module/panel proxies
    return { ifcType: 'IFCWALL', ns3451: '231', isExternal: true, loadBearing: true };
  }

  function inferNs3451ForExistingType(type, name, predef) {
    const t = type.toUpperCase();
    const low = `${name} ${predef}`.toLowerCase();
    if (t === 'IFCROOF') return { ns3451: '261', isExternal: true, loadBearing: true };
    if (t === 'IFCSLAB') {
      if (/baseslab|såle|saale|fundament/.test(low)) return { ns3451: '216', isExternal: true, loadBearing: true };
      return { ns3451: '251', isExternal: false, loadBearing: true };
    }
    if (t === 'IFCWINDOW' || t === 'IFCDOOR') return { ns3451: '234', isExternal: !/inner/.test(low), loadBearing: false };
    if (t === 'IFCCOLUMN') return { ns3451: '222', isExternal: false, loadBearing: true };
    if (t === 'IFCBEAM') return { ns3451: '223', isExternal: false, loadBearing: true };
    if (t === 'IFCELEMENTASSEMBLY') return { ns3451: '290', isExternal: true, loadBearing: true };
    if (t === 'IFCSPACE') return { ns3451: '200', isExternal: false, loadBearing: false };
    if (/inner|skille|lett/.test(low)) return { ns3451: '241', isExternal: false, loadBearing: true };
    return { ns3451: '231', isExternal: true, loadBearing: true };
  }

  function enhanceIFC(ifcText, options = {}) {
    const parsed = parseIFC(ifcText);
    const beforeAudit = auditIFC(parsed);
    if (!parsed.validStep) {
      return { valid: false, error: parsed.error, beforeAudit };
    }

    const targetSchema = options.targetSchema
      ? (String(options.targetSchema).toUpperCase() === 'IFC4' ? 'IFC4' : 'IFC2X3')
      : (parsed.schema === 'IFC4' ? 'IFC4' : 'IFC2X3');
    const isIfc4 = targetSchema === 'IFC4';

    const changelog = [];
    let nextId = parsed.maxId + 10;
    const allocEntity = (type, args) => {
      const id = nextId++;
      parsed.entities.set(id, { id, type, args });
      return id;
    };

    let guidSalt = 1;
    const freshGuid = (label) => encodeStepString(toIfcGuid(`ai_clean:${parsed.headerFileName}:${label}:${guidSalt++}`));
    const unixTs = Math.floor(Date.now() / 1000);

    // Finn eller opprett OwnerHistory
    let ownerHistId = null;
    for (const [id, ent] of parsed.entities.entries()) {
      if (ent.type === 'IFCOWNERHISTORY') {
        ownerHistId = id;
        if (!ent.args[7] || ent.args[7] === '$') {
          ent.args[7] = String(unixTs);
          changelog.push(`Fikset manglende CreationDate-tidsstempel i #${id}=IFCOWNERHISTORY.`);
        }
        if (ent.args[3] === '.ADDED.' && (!ent.args[4] || ent.args[4] === '$')) {
          ent.args[4] = ent.args[7];
        }
      }
    }
    if (!ownerHistId) {
      const org = allocEntity('IFCORGANIZATION', ['$', encodeStepString('Lindal Modul AS'), '$', '$', '$']);
      const app = allocEntity('IFCAPPLICATION', [`#${org}`, "'2026.2'", encodeStepString('Lindal AI IFC-Vask'), "'LINDAL_AI'"]);
      const per = allocEntity('IFCPERSON', ['$', encodeStepString('Arkitekter'), encodeStepString('Lindal Modul'), '$', '$', '$', '$', '$']);
      const pao = allocEntity('IFCPERSONANDORGANIZATION', [`#${per}`, `#${org}`, '$']);
      ownerHistId = allocEntity('IFCOWNERHISTORY', [`#${pao}`, `#${app}`, '$', '.NOCHANGE.', String(unixTs), '$', '$', String(unixTs)]);
    }

    // Finn GeometricRepresentationContext og Building / Storey
    let geomCtxId = null;
    let buildingId = null;
    let siteId = null;
    const storeyIds = [];
    for (const [id, ent] of parsed.entities.entries()) {
      if (ent.type === 'IFCGEOMETRICREPRESENTATIONCONTEXT' && !geomCtxId) geomCtxId = id;
      if (ent.type === 'IFCBUILDING' && !buildingId) buildingId = id;
      if (ent.type === 'IFCSITE' && !siteId) siteId = id;
      if (ent.type === 'IFCBUILDINGSTOREY') storeyIds.push(id);
    }

    // 1. Reparer alle ugyldige 22-tegns GlobalIds, norske æøå STEP-strenger (\X2\...\X0\) og skjemaforskjeller
    let fixedGuids = 0;
    let encodedUtf8Count = 0;
    for (const [id, ent] of parsed.entities.entries()) {
      ent.args = ent.args.map(arg => {
        if (arg.startsWith("'") && arg.endsWith("'") && /[^\x20-\x7E]/.test(arg)) {
          encodedUtf8Count++;
          return encodeStepString(decodeStepString(arg));
        }
        return arg;
      });
      if (ROOTED_WITH_GUID.has(ent.type) && ent.args[0]) {
        const g = decodeStepString(ent.args[0]);
        if (!isValidIfcGuid(g)) {
          ent.args[0] = freshGuid(`guid_${id}_${g}`);
          fixedGuids++;
        }
      }
      // Synkroniser eksisterende entiteter ved skjemakonvertering IFC2X3 <-> IFC4
      if (ent.type === 'IFCMATERIAL') {
        if (isIfc4 && ent.args.length < 3) ent.args = [ent.args[0], '$', '$'];
        else if (!isIfc4 && ent.args.length > 1) ent.args = [ent.args[0]];
      } else if (ent.type === 'IFCWALL' || ent.type === 'IFCWALLSTANDARDCASE') {
        ent.type = 'IFCWALL';
        while (ent.args.length < 8) ent.args.push('$');
        if (isIfc4) {
          if (ent.args.length === 8) ent.args.push('.STANDARD.');
        } else {
          if (ent.args.length > 8) ent.args = ent.args.slice(0, 8);
        }
      } else if (ent.type === 'IFCCOLUMN' || ent.type === 'IFCBEAM') {
        if (isIfc4 && ent.args.length === 8) ent.args.push(`.${ent.type.slice(3)}.`);
        else if (!isIfc4 && ent.args.length > 8) ent.args = ent.args.slice(0, 8);
      } else if (ent.type === 'IFCWINDOW') {
        if (isIfc4 && ent.args.length === 10) ent.args.push('.WINDOW.', '.SINGLE_PANEL.', '$');
        else if (!isIfc4 && ent.args.length > 10) ent.args = ent.args.slice(0, 10);
      } else if (ent.type === 'IFCDOOR') {
        if (isIfc4 && ent.args.length === 10) ent.args.push('.DOOR.', '.SINGLE_SWING_LEFT.', '$');
        else if (!isIfc4 && ent.args.length > 10) ent.args = ent.args.slice(0, 10);
      } else if (ent.type === 'IFCQUANTITYLENGTH' || ent.type === 'IFCQUANTITYAREA' || ent.type === 'IFCQUANTITYVOLUME') {
        if (isIfc4 && ent.args.length === 4) ent.args.push('$');
        else if (!isIfc4 && ent.args.length > 4) ent.args = ent.args.slice(0, 4);
      } else if (ent.type === 'IFCCLASSIFICATION') {
        if (isIfc4 && ent.args.length === 4) ent.args.push('$', '$', '$');
        else if (!isIfc4 && ent.args.length > 4) ent.args = ent.args.slice(0, 4);
      } else if (ent.type === 'IFCCLASSIFICATIONREFERENCE') {
        if (isIfc4 && ent.args.length === 4) ent.args.push('$', '$');
        else if (!isIfc4 && ent.args.length > 4) ent.args = ent.args.slice(0, 4);
      }
    }
    if (fixedGuids > 0) {
      changelog.push(`Konverterte ${fixedGuids} ugyldige UUID-er til ekte 22-tegns komprimerte IFC GlobalId-er.`);
    }
    if (encodedUtf8Count > 0) {
      changelog.push(`Sikret norsk tegnkoding (æ/ø/å → ISO-10303-21 \\X2\\-syntaks) i ${encodedUtf8Count} tekstfelt.`);
    }

    // 1b. Sikre 1:1 IfcProductDefinitionShape og IfcLocalPlacement per IfcProduct (IFC2X3 kardinalitetskrav)
    const ALL_PRODUCTS = new Set([...PHYSICAL_ELEMENT_TYPES, 'IFCSITE', 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCSPACE']);
    const usedShapes = new Set();
    const usedPlacements = new Set();
    let clonedInstances = 0;
    for (const [, ent] of parsed.entities.entries()) {
      if (!ALL_PRODUCTS.has(ent.type)) continue;
      const placeRef = extractRefIds(ent.args[5] || '')[0];
      if (placeRef && parsed.entities.has(placeRef)) {
        if (usedPlacements.has(placeRef)) {
          const origP = parsed.entities.get(placeRef);
          const copyP = allocEntity(origP.type, origP.args.slice());
          ent.args[5] = `#${copyP}`;
          clonedInstances++;
        } else {
          usedPlacements.add(placeRef);
        }
      }
      const shapeRef = extractRefIds(ent.args[6] || '')[0];
      if (shapeRef && parsed.entities.has(shapeRef)) {
        if (usedShapes.has(shapeRef)) {
          const origS = parsed.entities.get(shapeRef);
          const clonedRepRefs = extractRefIds(origS.args[2] || '').map(repId => {
            const origRep = parsed.entities.get(repId);
            return origRep ? `#${allocEntity(origRep.type, origRep.args.slice())}` : `#${repId}`;
          });
          const newArgs = origS.args.slice();
          if (clonedRepRefs.length > 0) newArgs[2] = `(${clonedRepRefs.join(',')})`;
          const copyS = allocEntity(origS.type, newArgs);
          ent.args[6] = `#${copyS}`;
          clonedInstances++;
        } else {
          usedShapes.add(shapeRef);
        }
      }
    }
    if (clonedInstances > 0) {
      changelog.push(`Separerte ${clonedInstances} delte IfcLocalPlacement / IfcProductDefinitionShape-instanser for streng 1:1 BIM-skjemakompatibilitet.`);
    }

    // 2. Normaliser ekstreme UTM/NTM-koordinater (> 2 000 m fra origo) til lokalt nullpunkt (0,0,0)
    let shiftedCoords = 0;
    let savedUtmOffset = null;
    for (const [, ent] of parsed.entities.entries()) {
      if (ent.type === 'IFCCARTESIANPOINT' && ent.args[0]) {
        const nums = ent.args[0].replace(/[()]/g, '').split(',').map(Number);
        if (nums.length >= 2 && nums.every(Number.isFinite) && Math.hypot(nums[0], nums[1]) > 2000) {
          if (!savedUtmOffset) savedUtmOffset = nums.slice();
          ent.args[0] = nums.length === 3 ? `(0.,0.,${stepReal(Math.min(Math.abs(nums[2]), 50), 2)})` : '(0.,0.)';
          shiftedCoords++;
        }
      }
    }
    if (shiftedCoords > 0 && savedUtmOffset) {
      changelog.push(`Flyttet ${shiftedCoords} globale UTM/NTM-ankerpunkter (${Math.round(savedUtmOffset[0])} Ø, ${Math.round(savedUtmOffset[1])} N) til lokalt nullpunkt (0,0,0) og lagret georeferanse i Pset_LindalGeoref.`);
      if (siteId || buildingId) {
        const pEast = allocEntity('IFCPROPERTYSINGLEVALUE', [encodeStepString('OriginalEastUTM'), '$', `IFCLENGTHMEASURE(${stepReal(savedUtmOffset[0], 2)})`, '$']);
        const pNorth = allocEntity('IFCPROPERTYSINGLEVALUE', [encodeStepString('OriginalNorthUTM'), '$', `IFCLENGTHMEASURE(${stepReal(savedUtmOffset[1], 2)})`, '$']);
        const geoPset = allocEntity('IFCPROPERTYSET', [freshGuid('georef'), `#${ownerHistId}`, encodeStepString('Pset_LindalGeoref'), '$', `(#${pEast},#${pNorth})`]);
        allocEntity('IFCRELDEFINESBYPROPERTIES', [freshGuid('rel_georef'), `#${ownerHistId}`, '$', '$', `(#${siteId || buildingId})`, `#${geoPset}`]);
      }
    }

    // 3. Dedupliser identiske IfcMaterial-entiteter
    const firstMatByName = new Map();
    const matRemap = new Map();
    for (const [id, ent] of parsed.entities.entries()) {
      if (ent.type === 'IFCMATERIAL') {
        const key = decodeStepString(ent.args[0] || '').toLowerCase().trim();
        if (firstMatByName.has(key)) {
          matRemap.set(id, firstMatByName.get(key));
        } else {
          firstMatByName.set(key, id);
        }
      }
    }
    if (matRemap.size > 0) {
      for (const [dupId] of matRemap.entries()) {
        parsed.entities.delete(dupId);
      }
      for (const [, ent] of parsed.entities.entries()) {
        ent.args = ent.args.map(a => a.replace(/#(\d+)/g, (full, numStr) => {
          const n = Number(numStr);
          return matRemap.has(n) ? `#${matRemap.get(n)}` : full;
        }));
      }
      changelog.push(`Slå sammen og fjernet ${matRemap.size} dupliserte IfcMaterial-definisjoner.`);
    }

    // 4. Sørg for at minst én IfcBuildingStorey finnes
    if (storeyIds.length === 0 && buildingId) {
      const bEnt = parsed.entities.get(buildingId);
      const bPlace = bEnt?.args[5] && bEnt.args[5] !== '$' ? bEnt.args[5] : '$';
      const stId = allocEntity('IFCBUILDINGSTOREY', [
        freshGuid('auto_storey_1'), `#${ownerHistId}`, encodeStepString('1. Etasje'), '$', '$',
        bPlace, '$', encodeStepString('1. Etasje'), '.ELEMENT.', '0.'
      ]);
      storeyIds.push(stId);
      allocEntity('IFCRELAGGREGATES', [freshGuid('rel_auto_st'), `#${ownerHistId}`, "'BuildingToStorey'", '$', `#${buildingId}`, `(#${stId})`]);
      changelog.push('Opprettet manglende IfcBuildingStorey («1. Etasje») og koblet til bygget.');
    }

    // Hjelper for å lage enkel nød-3D-boks dersom et objekt manglet Representation ($)
    const ensureFallbackGeometry = (ent, w = 3.9, d = 0.26, h = 2.65) => {
      if (ent.args[6] && ent.args[6] !== '$' && ent.type !== 'IFCELEMENTASSEMBLY') return false;
      if (ent.type === 'IFCELEMENTASSEMBLY' || !geomCtxId) return false;
      const pt2 = allocEntity('IFCCARTESIANPOINT', ['(0.,0.)']);
      const d2 = allocEntity('IFCDIRECTION', ['(1.,0.)']);
      const ax2 = allocEntity('IFCAXIS2PLACEMENT2D', [`#${pt2}`, `#${d2}`]);
      const prof = allocEntity('IFCRECTANGLEPROFILEDEF', ['.AREA.', '$', `#${ax2}`, stepReal(w), stepReal(d)]);
      const pt3 = allocEntity('IFCCARTESIANPOINT', ['(0.,0.,0.)']);
      const dz = allocEntity('IFCDIRECTION', ['(0.,0.,1.)']);
      const dx = allocEntity('IFCDIRECTION', ['(1.,0.,0.)']);
      const ax3 = allocEntity('IFCAXIS2PLACEMENT3D', [`#${pt3}`, `#${dz}`, `#${dx}`]);
      const solid = allocEntity('IFCEXTRUDEDAREASOLID', [`#${prof}`, `#${ax3}`, `#${dz}`, stepReal(h)]);
      const rep = allocEntity('IFCSHAPEREPRESENTATION', [`#${geomCtxId}`, "'Body'", "'SweptSolid'", `(#${solid})`]);
      const pds = allocEntity('IFCPRODUCTDEFINITIONSHAPE', ['$', '$', `(#${rep})`]);
      ent.args[6] = `#${pds}`;
      return true;
    };

    // 5. Reklassifiser alle IfcBuildingElementProxy til ekte IFC-klasser med eksakt IFC2X3 / IFC4 signatur
    let reclassifiedCount = 0;
    let addedGeomCount = 0;
    const elementMeta = new Map();

    for (const [id, ent] of parsed.entities.entries()) {
      if (!PHYSICAL_ELEMENT_TYPES.has(ent.type)) continue;

      const name = decodeStepString(ent.args[2] || '');
      const desc = decodeStepString(ent.args[3] || '');
      const objType = decodeStepString(ent.args[4] || '');

      if (ent.type === 'IFCBUILDINGELEMENTPROXY') {
        const cls = classifyProxyHeuristic(name, desc, objType);
        const base8 = [
          ent.args[0],
          ent.args[1] && ent.args[1] !== '$' ? ent.args[1] : `#${ownerHistId}`,
          ent.args[2] && ent.args[2] !== '$' ? ent.args[2] : encodeStepString('Bygningsdel ' + id),
          ent.args[3] || '$',
          ent.args[4] || '$',
          ent.args[5] || '$',
          ent.args[6] || '$',
          ent.args[7] && ent.args[7] !== '$' ? ent.args[7] : encodeStepString(`EL-${id}`)
        ];

        if (cls.ifcType === 'IFCWALL') {
          ent.type = 'IFCWALL';
          ent.args = isIfc4 ? [...base8, '.STANDARD.'] : base8;
        } else if (cls.ifcType === 'IFCSLAB') {
          ent.type = 'IFCSLAB';
          ent.args = [...base8, cls.predef || '.FLOOR.'];
        } else if (cls.ifcType === 'IFCROOF') {
          ent.type = 'IFCROOF';
          ent.args = [...base8, cls.predef || '.GABLE_ROOF.'];
        } else if (cls.ifcType === 'IFCWINDOW') {
          ent.type = 'IFCWINDOW';
          ent.args = isIfc4
            ? [...base8, stepReal(cls.h, 2), stepReal(cls.w, 2), '.WINDOW.', '.SINGLE_PANEL.', '$']
            : [...base8, stepReal(cls.h, 2), stepReal(cls.w, 2)];
        } else if (cls.ifcType === 'IFCDOOR') {
          ent.type = 'IFCDOOR';
          ent.args = isIfc4
            ? [...base8, stepReal(cls.h, 2), stepReal(cls.w, 2), '.DOOR.', '.SINGLE_SWING_LEFT.', '$']
            : [...base8, stepReal(cls.h, 2), stepReal(cls.w, 2)];
        } else if (cls.ifcType === 'IFCCOLUMN' || cls.ifcType === 'IFCBEAM') {
          ent.type = cls.ifcType;
          ent.args = isIfc4 ? [...base8, cls.ifcType === 'IFCCOLUMN' ? '.COLUMN.' : '.BEAM.'] : base8;
        }

        reclassifiedCount++;
        elementMeta.set(id, { ns3451: cls.ns3451, isExternal: cls.isExternal, loadBearing: cls.loadBearing });
        changelog.push(`Reklassifiserte #${id} "${name || 'Proxy'}" fra IfcBuildingElementProxy → ${ent.type} (NS 3451: ${cls.ns3451}).`);
      } else {
        elementMeta.set(id, inferNs3451ForExistingType(ent.type, name, ent.args[8] || ''));
      }

      if (ensureFallbackGeometry(ent)) {
        addedGeomCount++;
      }
    }

    if (addedGeomCount > 0) {
      changelog.push(`Genererte 3D SweptSolid-volumgeometri for ${addedGeomCount} element(er) som manglet 3D-representasjon.`);
    }

    // 6. Koble fritthengende elementer til første etasje
    const alreadyContained = new Set();
    for (const [, ent] of parsed.entities.entries()) {
      if (ent.type === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') {
        extractRefIds(ent.args[4]).forEach(eid => alreadyContained.add(eid));
      } else if (ent.type === 'IFCRELAGGREGATES') {
        extractRefIds(ent.args[5]).forEach(eid => alreadyContained.add(eid));
      }
    }
    const orphans = [];
    for (const [id] of elementMeta.entries()) {
      if (!alreadyContained.has(id)) orphans.push(`#${id}`);
    }
    if (orphans.length > 0 && storeyIds.length > 0) {
      allocEntity('IFCRELCONTAINEDINSPATIALSTRUCTURE', [
        freshGuid('rel_orphans'), `#${ownerHistId}`, "'AI_Etasjekobling'", '$', `(${orphans.join(',')})`, `#${storeyIds[0]}`
      ]);
      changelog.push(`Koblet ${orphans.length} fritthengende bygningsdel(er) til #${storeyIds[0]} (IfcBuildingStorey).`);
    }

    // 7. Injiser manglende Pset_*Common, Qto og NS 3451-klassifisering
    const hasCommonPset = new Set();
    const hasQto = new Set();
    const hasClassification = new Set();
    for (const [, ent] of parsed.entities.entries()) {
      if (ent.type === 'IFCRELDEFINESBYPROPERTIES') {
        const pId = extractRefIds(ent.args[5])[0];
        const pEnt = parsed.entities.get(pId);
        const targets = extractRefIds(ent.args[4]);
        if (pEnt?.type === 'IFCELEMENTQUANTITY') {
          targets.forEach(t => hasQto.add(t));
        } else if (pEnt?.type === 'IFCPROPERTYSET' && /^Pset_.*Common$/i.test(decodeStepString(pEnt.args[2] || ''))) {
          targets.forEach(t => hasCommonPset.add(t));
        }
      } else if (ent.type === 'IFCRELASSOCIATESCLASSIFICATION') {
        extractRefIds(ent.args[4]).forEach(t => hasClassification.add(t));
      }
    }

    let addedPsets = 0;
    let addedQtos = 0;
    const nsToAttach = {};

    for (const [id, meta] of elementMeta.entries()) {
      const ent = parsed.entities.get(id);
      if (!ent || ent.type === 'IFCELEMENTASSEMBLY') continue;

      if (!hasCommonPset.has(id)) {
        const psetName = ent.type === 'IFCSLAB' ? 'Pset_SlabCommon'
          : ent.type === 'IFCROOF' ? 'Pset_RoofCommon'
          : ent.type === 'IFCWINDOW' ? 'Pset_WindowCommon'
          : ent.type === 'IFCDOOR' ? 'Pset_DoorCommon'
          : 'Pset_WallCommon';
        const pExt = allocEntity('IFCPROPERTYSINGLEVALUE', ["'IsExternal'", '$', `IFCBOOLEAN(${meta.isExternal ? '.T.' : '.F.'})`, '$']);
        const props = [`#${pExt}`];
        if (ent.type !== 'IFCWINDOW' && ent.type !== 'IFCDOOR') {
          const pLb = allocEntity('IFCPROPERTYSINGLEVALUE', ["'LoadBearing'", '$', `IFCBOOLEAN(${meta.loadBearing ? '.T.' : '.F.'})`, '$']);
          props.push(`#${pLb}`);
        }
        const pRef = allocEntity('IFCPROPERTYSINGLEVALUE', ["'Reference'", '$', `IFCLABEL(${encodeStepString('NS3451-' + meta.ns3451)})`, '$']);
        props.push(`#${pRef}`);
        const psetId = allocEntity('IFCPROPERTYSET', [freshGuid('pset_' + id), `#${ownerHistId}`, encodeStepString(psetName), '$', `(${props.join(',')})`]);
        allocEntity('IFCRELDEFINESBYPROPERTIES', [freshGuid('rel_p_' + id), `#${ownerHistId}`, '$', '$', `(#${id})`, `#${psetId}`]);
        addedPsets++;
      }

      if (!hasQto.has(id)) {
        const qAreaArgs = isIfc4 ? ["'GrossArea'", '$', '$', '12.5', '$'] : ["'GrossArea'", '$', '$', '12.5'];
        const qVolArgs = isIfc4 ? ["'NetVolume'", '$', '$', '2.8', '$'] : ["'NetVolume'", '$', '$', '2.8'];
        const qa = allocEntity('IFCQUANTITYAREA', qAreaArgs);
        const qv = allocEntity('IFCQUANTITYVOLUME', qVolArgs);
        const qtoId = allocEntity('IFCELEMENTQUANTITY', [freshGuid('qto_' + id), `#${ownerHistId}`, "'Qto_BaseQuantities'", '$', "'AI_Estimat'", `(#${qa},#${qv})`]);
        allocEntity('IFCRELDEFINESBYPROPERTIES', [freshGuid('rel_q_' + id), `#${ownerHistId}`, '$', '$', `(#${id})`, `#${qtoId}`]);
        addedQtos++;
      }

      if (!hasClassification.has(id)) {
        if (!nsToAttach[meta.ns3451]) nsToAttach[meta.ns3451] = [];
        nsToAttach[meta.ns3451].push(`#${id}`);
      }
    }

    if (addedPsets > 0) changelog.push(`La til manglende Pset_*Common (IsExternal, LoadBearing, Reference) på ${addedPsets} bygningsdeler.`);
    if (addedQtos > 0) changelog.push(`La til mengdefelter (IfcElementQuantity / Qto) på ${addedQtos} bygningsdeler.`);

    const nsCodes = Object.keys(nsToAttach);
    if (nsCodes.length > 0) {
      const clsSysArgs = isIfc4
        ? [encodeStepString('Standard Norge'), "'NS 3451:2022'", '$', encodeStepString('NS 3451 Bygningsdelstabellen'), '$', '$', '$']
        : [encodeStepString('Standard Norge'), "'NS 3451:2022'", '$', encodeStepString('NS 3451 Bygningsdelstabellen')];
      const clsSysId = allocEntity('IFCCLASSIFICATION', clsSysArgs);
      let classifiedTotal = 0;
      for (const code of nsCodes) {
        const info = NS3451_CATALOG[code] || { code, name: 'Bygningsdel ' + code };
        const refArgs = isIfc4
          ? ['$', encodeStepString(info.code), encodeStepString(info.name), `#${clsSysId}`, '$', '$']
          : ['$', encodeStepString(info.code), encodeStepString(info.name), `#${clsSysId}`];
        const refId = allocEntity('IFCCLASSIFICATIONREFERENCE', refArgs);
        allocEntity('IFCRELASSOCIATESCLASSIFICATION', [
          freshGuid('rel_ns_' + code), `#${ownerHistId}`, encodeStepString('NS 3451 ' + code), '$', `(${nsToAttach[code].join(',')})`, `#${refId}`
        ]);
        classifiedTotal += nsToAttach[code].length;
      }
      changelog.push(`Klassifiserte ${classifiedTotal} bygningsdeler etter norsk NS 3451:2022 (${nsCodes.join(', ')}).`);
    }

    // Skriv ut ny, ren STEP-fil sortert etter #id
    const sortedIds = Array.from(parsed.entities.keys()).sort((a, b) => a - b);
    const bodyLines = sortedIds.map(id => {
      const e = parsed.entities.get(id);
      return `#${e.id}=${e.type}(${e.args.join(',')});`;
    });

    const mvd = isIfc4 ? 'ViewDefinition [ReferenceView_V1.2]' : 'ViewDefinition [CoordinationView_V2.0]';
    const cleanBase = parsed.headerFileName.replace(/\.ifc$/i, '');
    const outFileName = `${cleanBase}_AI_vasket_${targetSchema.toLowerCase()}.ifc`;
    const isoNow = new Date().toISOString().slice(0, 19);

    const enhancedIfc = [
      'ISO-10303-21;',
      'HEADER;',
      `FILE_DESCRIPTION(('${mvd}'),'2;1');`,
      `FILE_NAME(${encodeStepString(outFileName)},'${isoNow}',(${encodeStepString('Lindal Modul Arkitekter')}),(${encodeStepString('Lindal Modul AS')}),'Lindal Modul AI IFC-Eksportvask 2026.2',${encodeStepString(parsed.originatingSystem + ' -> Lindal AI Clean')},'');`,
      `FILE_SCHEMA(('${targetSchema}'));`,
      'ENDSEC;',
      'DATA;',
      ...bodyLines,
      'ENDSEC;',
      'END-ISO-10303-21;'
    ].join('\n');

    const afterAudit = auditIFC(enhancedIfc);
    const elementsSummary = extractElementsSummary(enhancedIfc);

    return {
      valid: true,
      fileName: outFileName,
      schema: targetSchema,
      ifcContent: enhancedIfc,
      beforeAudit,
      afterAudit,
      reclassifiedCount,
      changelog,
      elementsSummary
    };
  }

  /* ---------- 7. Uttrekk av Mengdetabell & 3D-forhåndsvisning fra IFC ---------- */
  function extractElementsSummary(ifcOrParsed) {
    const parsed = typeof ifcOrParsed === 'string' ? parseIFC(ifcOrParsed) : ifcOrParsed;
    if (!parsed || !parsed.validStep) return [];

    const nsByElem = new Map();
    const storeyByElem = new Map();
    const qtoByElem = new Map();

    for (const [, ent] of parsed.entities.entries()) {
      if (ent.type === 'IFCRELASSOCIATESCLASSIFICATION') {
        const refId = extractRefIds(ent.args[5])[0];
        const refEnt = parsed.entities.get(refId);
        const code = refEnt ? decodeStepString(refEnt.args[1] || '') : '';
        extractRefIds(ent.args[4]).forEach(eid => nsByElem.set(eid, code));
      } else if (ent.type === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') {
        const stId = extractRefIds(ent.args[5])[0];
        const stEnt = parsed.entities.get(stId);
        const stName = stEnt ? decodeStepString(stEnt.args[2] || '') : '1. Etasje';
        extractRefIds(ent.args[4]).forEach(eid => storeyByElem.set(eid, stName));
      } else if (ent.type === 'IFCRELAGGREGATES') {
        const relId = extractRefIds(ent.args[4])[0];
        const relEnt = parsed.entities.get(relId);
        if (relEnt && relEnt.type === 'IFCELEMENTASSEMBLY') {
          const parentSt = storeyByElem.get(relId) || 'Moduletasje';
          const modName = decodeStepString(relEnt.args[7] || relEnt.args[2] || 'Modul');
          extractRefIds(ent.args[5]).forEach(eid => storeyByElem.set(eid, `${parentSt} (${modName})`));
        }
      } else if (ent.type === 'IFCRELDEFINESBYPROPERTIES') {
        const pId = extractRefIds(ent.args[5])[0];
        const pEnt = parsed.entities.get(pId);
        if (pEnt?.type === 'IFCELEMENTQUANTITY') {
          let area = 0, vol = 0;
          for (const qId of extractRefIds(pEnt.args[5])) {
            const qEnt = parsed.entities.get(qId);
            if (!qEnt) continue;
            if (qEnt.type === 'IFCQUANTITYAREA') area = Number(qEnt.args[3]) || area;
            if (qEnt.type === 'IFCQUANTITYVOLUME') vol = Number(qEnt.args[3]) || vol;
          }
          extractRefIds(ent.args[4]).forEach(eid => qtoByElem.set(eid, { area, vol }));
        }
      }
    }

    const rows = [];
    for (const [id, ent] of parsed.entities.entries()) {
      if (!PHYSICAL_ELEMENT_TYPES.has(ent.type) || ent.type === 'IFCELEMENTASSEMBLY') continue;
      const q = qtoByElem.get(id) || { area: 0, vol: 0 };
      rows.push({
        stepId: `#${id}`,
        ifcClass: ent.type,
        ns3451: nsByElem.get(id) || '–',
        storey: storeyByElem.get(id) || 'Ikke tilordnet',
        name: decodeStepString(ent.args[2] || `Element #${id}`),
        tag: decodeStepString(ent.args[7] || ''),
        areaM2: +q.area.toFixed(2),
        volumeM3: +q.vol.toFixed(2),
        isProxy: ent.type === 'IFCBUILDINGELEMENTPROXY'
      });
    }
    return rows;
  }

  /* ---------- 8. Realistiske Rå CAD-Eksempelfiler (Archicad & Revit) ---------- */
  function generateSampleDirtyIFC(preset = 'archicad') {
    const isRevit = preset === 'revit';
    const cadName = isRevit ? 'Autodesk Revit 2025.2 (uten NS 3451 oppsett)' : 'GRAPHISOFT ARCHICAD 27.0.0 NOR (Standard eksport uten translator-vask)';
    const fileName = isRevit ? 'Raa_Revit_Tilbygg_Usortert.ifc' : 'Raa_Archicad_Enebolig_UtenMapping.ifc';

    // Vi genererer en ekte STEP-fil med faktisk 3D SweptSolid-geometri, men med de klassiske feilene arkitekter opplever:
    // - Ugyldige 36-tegns UUID-er blandet inn
    // - IfcBuildingElementProxy for yttervegger, innervegger, bjelkelag, vinduer og saltak
    // - UTM-koordinatforskyvning langt fra origo (494120, 6496850)
    // - Dupliserte IfcMaterial-oppføringer
    // - Manglende Pset_*Common, NS 3451 og Qto-mengder
    return `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]'),'2;1');
FILE_NAME('${fileName}','2026-12-04T09:15:00',('Arkitekt'),('Tegnekontor'),'CAD IFC Exporter','${cadName}','');
FILE_SCHEMA(('IFC2X3'));
ENDSEC;
DATA;
#1=IFCORGANIZATION($,'Arkitektkontor',$,$,$);
#2=IFCAPPLICATION(#1,'27.0','${isRevit ? 'Revit' : 'ARCHICAD'}','CAD');
#3=IFCPERSON($,'Arkitekt',$,$,$,$,$,$);
#4=IFCPERSONANDORGANIZATION(#3,#1,$);
#5=IFCOWNERHISTORY(#4,#2,$,.ADDED.,$,$,$,$);
#6=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);
#7=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);
#8=IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.);
#9=IFCUNITASSIGNMENT((#6,#7,#8));
#10=IFCCARTESIANPOINT((0.,0.,0.));
#11=IFCDIRECTION((0.,0.,1.));
#12=IFCDIRECTION((1.,0.,0.));
#13=IFCAXIS2PLACEMENT3D(#10,#11,#12);
#14=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#13,$);
#15=IFCPROJECT('11111111-2222-3333-4444-555555555555',#5,'${isRevit ? 'Tilbygg Enebolig' : 'Enebolig Skisseprosjekt'}',$,$,$,$,(#14),#9);
#16=IFCCARTESIANPOINT((494120.5,6496850.2,18.4));
#17=IFCAXIS2PLACEMENT3D(#16,#11,#12);
#18=IFCLOCALPLACEMENT($,#17);
#19=IFCSITE('22222222-3333-4444-5555-666666666666',#5,'Tomt Tvedestrand',$,$,#18,$,$,.ELEMENT.,$,$,$,$,$);
#20=IFCLOCALPLACEMENT(#18,#13);
#21=IFCBUILDING('33333333-4444-5555-6666-777777777777',#5,'Boligbygg',$,$,#20,$,$,.ELEMENT.,$,$,$);
#22=IFCRELAGGREGATES('44444444-5555-6666-7777-888888888888',#5,'ProjSite',$,#15,(#19));
#23=IFCRELAGGREGATES('55555555-6666-7777-8888-999999999999',#5,'SiteBldg',$,#19,(#21));
#24=IFCBUILDINGSTOREY('66666666-7777-8888-9999-000000000001',#5,'1. Etasje',$,$,#20,$,$,.ELEMENT.,0.);
#25=IFCRELAGGREGATES('66666666-7777-8888-9999-000000000002',#5,'BldgStorey',$,#21,(#24));
#30=IFCCARTESIANPOINT((0.,0.));
#31=IFCDIRECTION((1.,0.));
#32=IFCAXIS2PLACEMENT2D(#30,#31);
#33=IFCMATERIAL(' Konstruksjonstre Gran ');
#34=IFCMATERIAL('konstruksjonstre gran');
#35=IFCMATERIAL('Konstruksjonstre Gran');
#36=IFCMATERIAL('Betong C30');
#40=IFCRECTANGLEPROFILEDEF(.AREA.,$,#32,11.7,10.2);
#41=IFCEXTRUDEDAREASOLID(#40,#13,#11,0.3);
#42=IFCSHAPEREPRESENTATION(#14,'Body','SweptSolid',(#41));
#43=IFCPRODUCTDEFINITIONSHAPE($,$,(#42));
#44=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000001',#5,'Betongsåle Fundament',$,'Lag_Grunnmur',#20,#43,'P-01',.ELEMENT.);
#50=IFCCARTESIANPOINT((0.,4.97,0.3));
#51=IFCAXIS2PLACEMENT3D(#50,#11,#12);
#52=IFCLOCALPLACEMENT(#20,#51);
#53=IFCRECTANGLEPROFILEDEF(.AREA.,$,#32,11.7,0.26);
#54=IFCEXTRUDEDAREASOLID(#53,#13,#11,2.65);
#55=IFCSHAPEREPRESENTATION(#14,'Body','SweptSolid',(#54));
#56=IFCPRODUCTDEFINITIONSHAPE($,$,(#55));
#57=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000002',#5,'Yttervegg Sør Bindingsverk',$,'Vegg_Ytter',#52,#56,'P-02',.ELEMENT.);
#60=IFCCARTESIANPOINT((0.,-4.97,0.3));
#61=IFCAXIS2PLACEMENT3D(#60,#11,#12);
#62=IFCLOCALPLACEMENT(#20,#61);
#63=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000003',#5,'Yttervegg Nord Bindingsverk',$,'Vegg_Ytter',#62,#56,'P-03',.ELEMENT.);
#70=IFCCARTESIANPOINT((0.,0.,0.3));
#71=IFCAXIS2PLACEMENT3D(#70,#11,#12);
#72=IFCLOCALPLACEMENT(#20,#71);
#73=IFCRECTANGLEPROFILEDEF(.AREA.,$,#32,0.16,9.68);
#74=IFCEXTRUDEDAREASOLID(#73,#13,#11,2.65);
#75=IFCSHAPEREPRESENTATION(#14,'Body','SweptSolid',(#74));
#76=IFCPRODUCTDEFINITIONSHAPE($,$,(#75));
#77=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000004',#5,'Bærende Innervegg Modulskille',$,'Vegg_Inner',#72,#76,'P-04',.ELEMENT.);
#80=IFCCARTESIANPOINT((0.,0.,2.95));
#81=IFCAXIS2PLACEMENT3D(#80,#11,#12);
#82=IFCLOCALPLACEMENT(#20,#81);
#83=IFCRECTANGLEPROFILEDEF(.AREA.,$,#32,11.7,10.2);
#84=IFCEXTRUDEDAREASOLID(#83,#13,#11,0.25);
#85=IFCSHAPEREPRESENTATION(#14,'Body','SweptSolid',(#84));
#86=IFCPRODUCTDEFINITIONSHAPE($,$,(#85));
#87=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000005',#5,'Etasjeskille Bjelkelagskassett',$,'Dekke_Tre',#82,#86,'P-05',.ELEMENT.);
#90=IFCCARTESIANPOINT((0.,5.02,1.1));
#91=IFCAXIS2PLACEMENT3D(#90,#11,#12);
#92=IFCLOCALPLACEMENT(#20,#91);
#93=IFCRECTANGLEPROFILEDEF(.AREA.,$,#32,2.1,0.12);
#94=IFCEXTRUDEDAREASOLID(#93,#13,#11,1.5);
#95=IFCSHAPEREPRESENTATION(#14,'Body','SweptSolid',(#94));
#96=IFCPRODUCTDEFINITIONSHAPE($,$,(#95));
#97=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000006',#5,'Panoramavindu Sør 3-lags',$,'Vindu_3D',#92,#96,'P-06',.ELEMENT.);
#100=IFCCARTESIANPOINT((-5.8,0.,0.3));
#101=IFCAXIS2PLACEMENT3D(#100,#11,#12);
#102=IFCLOCALPLACEMENT(#20,#101);
#103=IFCRECTANGLEPROFILEDEF(.AREA.,$,#32,0.10,1.0);
#104=IFCEXTRUDEDAREASOLID(#103,#13,#11,2.1);
#105=IFCSHAPEREPRESENTATION(#14,'Body','SweptSolid',(#104));
#106=IFCPRODUCTDEFINITIONSHAPE($,$,(#105));
#107=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000007',#5,'Ytterdør Inngang Vest',$,'Dor_3D',#102,#106,'P-07',.ELEMENT.);
#110=IFCCARTESIANPOINT((0.,0.,3.2));
#111=IFCAXIS2PLACEMENT3D(#110,#11,#12);
#112=IFCLOCALPLACEMENT(#20,#111);
#113=IFCRECTANGLEPROFILEDEF(.AREA.,$,#32,12.4,10.9);
#114=IFCEXTRUDEDAREASOLID(#113,#13,#11,2.2);
#115=IFCSHAPEREPRESENTATION(#14,'Body','SweptSolid',(#114));
#116=IFCPRODUCTDEFINITIONSHAPE($,$,(#115));
#117=IFCBUILDINGELEMENTPROXY('77777777-8888-9999-0000-000000000008',#5,'Saltak Sperrekonstruksjon 27gr',$,'Tak_3D',#112,#116,'P-08',.ELEMENT.);
#120=IFCRELCONTAINEDINSPATIALSTRUCTURE('77777777-8888-9999-0000-000000000099',#5,'Storey',$,(#44,#57,#63,#77),#24);
#121=IFCRELASSOCIATESMATERIAL('77777777-8888-9999-0000-000000000100',#5,$,$,(#57),#33);
#122=IFCRELASSOCIATESMATERIAL('77777777-8888-9999-0000-000000000101',#5,$,$,(#63),#34);
#123=IFCRELASSOCIATESMATERIAL('77777777-8888-9999-0000-000000000102',#5,$,$,(#87),#35);
#124=IFCRELASSOCIATESMATERIAL('77777777-8888-9999-0000-000000000103',#5,$,$,(#44),#36);
ENDSEC;
END-ISO-10303-21;`;
  }

  /* ---------- 9. Web-vennlig glTF 2.0 Eksport & NS 3451 CSV Mengdeliste ---------- */
  function encodeBase64Bytes(uint8) {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(uint8.buffer, uint8.byteOffset, uint8.byteLength).toString('base64');
    }
    let bin = '';
    for (let i = 0; i < uint8.length; i++) bin += String.fromCharCode(uint8[i]);
    return btoa(bin);
  }

  function exportGLTF(spec = {}) {
    const modCount = Math.max(1, Math.min(12, Math.round(Number(spec.moduleCount ?? spec.modCount ?? 3))));
    const modLen = Math.max(4.0, Math.min(16.0, Number(spec.moduleLength ?? spec.modLen ?? 10.2)));
    const modWidth = Math.max(2.4, Math.min(5.0, Number(spec.moduleWidth ?? spec.modWidth ?? 3.9)));
    const floors = Math.max(1, Math.min(4, Math.round(Number(spec.floors ?? 2))));
    const roofRaw = String(spec.roofType ?? spec.roof ?? 'saltak').toLowerCase();
    const roof = roofRaw.startsWith('pult') ? 'pulttak' : (roofRaw === 'flatt' ? 'flatt' : 'saltak');
    const projectName = String(spec.projectName || `LindalModul_${modCount}x${floors}`);

    const totalW = modCount * modWidth;
    const totalL = modLen;
    const floorH = 2.9;
    const plinthH = 0.30;

    const positions = [];
    const indices = [];
    const pushQuad = (p0, p1, p2, p3) => {
      const base = positions.length / 3;
      positions.push(...p0, ...p1, ...p2, ...p3);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const pushTri = (p0, p1, p2) => {
      const base = positions.length / 3;
      positions.push(...p0, ...p1, ...p2);
      indices.push(base, base + 1, base + 2);
    };
    const pushBox = (x0, y0, z0, x1, y1, z1) => {
      pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
      pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
      pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
      pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      pushQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
      pushQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    };

    // glTF uses Y-up right-handed coordinates
    pushBox(-totalW / 2 - 0.15, 0, -totalL / 2 - 0.15, totalW / 2 + 0.15, plinthH, totalL / 2 + 0.15);
    for (let fl = 0; fl < floors; fl++) {
      const y0 = plinthH + fl * floorH;
      const y1 = y0 + floorH;
      for (let m = 0; m < modCount; m++) {
        const x0 = -totalW / 2 + m * modWidth + 0.01;
        const x1 = x0 + modWidth - 0.02;
        pushBox(x0, y0, -totalL / 2, x1, y1, totalL / 2);
      }
    }
    const roofY = plinthH + floors * floorH;
    const rx0 = -totalW / 2 - 0.35, rx1 = totalW / 2 + 0.35;
    const rz0 = -totalL / 2 - 0.35, rz1 = totalL / 2 + 0.35;
    if (roof === 'saltak') {
      const rh = (totalL / 2) * Math.tan(27 * Math.PI / 180);
      pushQuad([rx0, roofY, rz1], [rx1, roofY, rz1], [rx1, roofY + rh, 0], [rx0, roofY + rh, 0]);
      pushQuad([rx1, roofY, rz0], [rx0, roofY, rz0], [rx0, roofY + rh, 0], [rx1, roofY + rh, 0]);
      pushTri([rx1, roofY, rz0], [rx1, roofY + rh, 0], [rx1, roofY, rz1]);
      pushTri([rx0, roofY, rz1], [rx0, roofY + rh, 0], [rx0, roofY, rz0]);
    } else if (roof === 'pulttak') {
      const rh = totalL * Math.tan(9 * Math.PI / 180);
      pushQuad([rx1, roofY, rz0], [rx0, roofY, rz0], [rx0, roofY + rh, rz1], [rx1, roofY + rh, rz1]);
      pushQuad([rx0, roofY, rz1], [rx1, roofY, rz1], [rx1, roofY + rh, rz1], [rx0, roofY + rh, rz1]);
      pushTri([rx1, roofY, rz0], [rx1, roofY + rh, rz1], [rx1, roofY, rz1]);
      pushTri([rx0, roofY, rz1], [rx0, roofY + rh, rz1], [rx0, roofY, rz0]);
    } else {
      pushBox(rx0 + 0.15, roofY, rz0 + 0.15, rx1 - 0.15, roofY + 0.42, rz1 - 0.15);
    }

    const posFloat = new Float32Array(positions);
    const idxUint16 = new Uint16Array(indices);
    const posByteLen = posFloat.byteLength;
    const idxByteLen = idxUint16.byteLength;
    const pad = (4 - (idxByteLen % 4)) % 4;
    const totalBytes = posByteLen + idxByteLen + pad;
    const buf = new Uint8Array(totalBytes);
    buf.set(new Uint8Array(posFloat.buffer), 0);
    buf.set(new Uint8Array(idxUint16.buffer), posByteLen);

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < posFloat.length; i += 3) {
      if (posFloat[i] < minX) minX = posFloat[i];
      if (posFloat[i] > maxX) maxX = posFloat[i];
      if (posFloat[i + 1] < minY) minY = posFloat[i + 1];
      if (posFloat[i + 1] > maxY) maxY = posFloat[i + 1];
      if (posFloat[i + 2] < minZ) minZ = posFloat[i + 2];
      if (posFloat[i + 2] > maxZ) maxZ = posFloat[i + 2];
    }

    const gltf = {
      asset: { version: '2.0', generator: 'Lindal Modul AI BIM Engine 2026.2' },
      scene: 0,
      scenes: [{ name: projectName, nodes: [0] }],
      nodes: [{ name: projectName, mesh: 0 }],
      materials: [{
        name: 'Lindal_Nordisk_Tre',
        doubleSided: true,
        pbrMetallicRoughness: { baseColorFactor: [0.78, 0.66, 0.49, 1.0], metallicFactor: 0.05, roughnessFactor: 0.78 }
      }],
      meshes: [{
        name: projectName,
        primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }]
      }],
      buffers: [{
        byteLength: totalBytes,
        uri: 'data:application/octet-stream;base64,' + encodeBase64Bytes(buf)
      }],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: posByteLen, target: 34962 },
        { buffer: 0, byteOffset: posByteLen, byteLength: idxByteLen, target: 34963 }
      ],
      accessors: [
        {
          bufferView: 0, byteOffset: 0, componentType: 5126, count: posFloat.length / 3, type: 'VEC3',
          min: [+minX.toFixed(4), +minY.toFixed(4), +minZ.toFixed(4)],
          max: [+maxX.toFixed(4), +maxY.toFixed(4), +maxZ.toFixed(4)]
        },
        {
          bufferView: 1, byteOffset: 0, componentType: 5123, count: idxUint16.length, type: 'SCALAR'
        }
      ]
    };

    const safeFile = projectName.replace(/[^A-Za-z0-9_-]+/g, '_') || 'LindalModul';
    return {
      fileName: `${safeFile}.gltf`,
      gltfJson: JSON.stringify(gltf, null, 2),
      vertexCount: posFloat.length / 3,
      triangleCount: idxUint16.length / 3
    };
  }

  function exportCSVQuantities(rows) {
    const list = Array.isArray(rows) ? rows : [];
    const header = ['ID / Tag', 'IFC-klasse', 'NS 3451-kode', 'NS 3451 Beskrivelse', 'Etasje / Modul', 'Navn', 'Areal (m2)', 'Volum (m3)'];
    const escCsv = (val) => {
      const s = String(val ?? '');
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = ['\uFEFF' + header.join(';')];
    for (const r of list) {
      const code = r.ns3451 || '–';
      const nsDesc = NS3451_CATALOG[code]?.name || 'Ikke klassifisert';
      lines.push([
        r.id || r.tag || r.stepId || '',
        r.ifcClass || '',
        code,
        nsDesc,
        r.module ? `${r.storey} / ${r.module}` : (r.storey || ''),
        r.name || '',
        String(r.areaM2 ?? 0).replace('.', ','),
        String(r.volumeM3 ?? 0).replace('.', ',')
      ].map(escCsv).join(';'));
    }
    return lines.join('\r\n');
  }

  /* ---------- 10. Tegneprogram-spesifikke Eksportoppskrifter for Arkitekten ---------- */
  const CAD_GUIDES = {
    archicad: {
      title: 'Archicad 27 / 28 (Graphisoft)',
      summary: 'Slik unngår du at Archicad eksporterer elementer som IfcBuildingElementProxy eller med feil nullpunkt:',
      steps: [
        'Åpne Fil → Samarbeid → IFC → IFC-oversettere (Translators) og velg «IFC4 Reference View» eller «Norsk BIM / Statsbygg SIMBA» i stedet for generisk CAD-eksport.',
        'Under Type Mapping (Klassifisering): Map Archicad Bygningsdeler (Vegg, Dekke, Tak, Vindu, Dør) via «ARCHICAD Klassifisering v2.0» → IFC-typer + NS 3451.',
        'Unngå Morph / Objekt uten klassifisering: Sett «Klassifisering» på egendefinerte tre-/modulelementer (f.eks. Vegg / Bjelke / ElementAssembly), ellers blir de automatisk IfcBuildingElementProxy.',
        'Under Geometri-konvertering: Bruk «Ekstrudert / SweptSolid geometri der mulig» — unngå å sprenge alt til tunge B-rep trekanter.',
        'Under Data-konvertering: Kryss av for «IFC Base Quantities (Qto)» og «IFC Common Property Sets» (gir IsExternal og LoadBearing automatisk).',
        'Nullpunkt: Plasser prosjektet nær Archicad Prosjektorigo (0,0,0) og legg NTM/EUREF89-koordinater i «Survey Point / Landmålerpunkt» — eksporter relativt til Prosjektorigo!'
      ]
    },
    revit: {
      title: 'Autodesk Revit 2025 / 2026',
      summary: 'Slik får du ren IFC fra Revit uten feil etasjekobling og uten uklassifiserte Generic Models:',
      steps: [
        'Installer oppdatert åpen kildekode «IFC for Revit» fra Autodesk App Store, og velg File → Export → IFC → Modify Setup.',
        'Unngå «Generic Models» uten IFC Export As: På familier for moduler og spesialelementer, fyll ut parameteren «IfcExportAs» (f.eks. IfcElementAssembly eller IfcWall) og «IfcExportType».',
        'Property Sets-fanen: Huk av for «Export IFC common property sets» og «Export base quantities» (Qto_WallBaseQuantities osv.).',
        'Level / Etasjesortering: Huk kun av «Building Story» på faktiske hovedetasjer (1. Etasje, 2. Etasje) — fjern haken på hjelpeplan som «Topp vindu» eller «Overkant bjelke»!',
        'Coordinate Base: Velg «Internal Origin» eller «Project Base Point» som lokal (0,0,0), og huk av «Include IFCSITE elevation» for riktig moh. fra Kartverket.',
        'NS 3451: Bruk Revit Classification Manager (NS 3451-tabell) eller slipp den rå .ifc-filen rett i AI-vasken over for automatisk NS 3451-koding!'
      ]
    },
    vectorworks: {
      title: 'Vectorworks Architect / DDS-CAD',
      summary: 'Raskeste vei fra Vectorworks eller DDS-CAD til feilfri Lindal Modul BIM-fil:',
      steps: [
        'Bruk Data Manager (Vectorworks) til å sjekke at hybride 2D/3D-symboler har tilknyttet IfcWall / IfcSlab / IfcWindow data-sett før eksport.',
        'Eksporter kun synlige konstruksjonslag knyttet til gyldige «Stories» — skjul rene 2D-møbleringslag som ellers blåser opp filstørrelsen med 80 %.',
        'Velg eksport i meter (SI-enhet METRE) og sjekk at brukerorigo samsvarer med byggets hjørne/akser.',
        'Kjør eksportfilen gjennom Lindal AI IFC-vasken her på siden før utsendelse til RIB, energirådgiver eller produksjon på Grenstøl!'
      ]
    }
  };

  function getCadExportGuide(key) {
    return CAD_GUIDES[key] || CAD_GUIDES.archicad;
  }

  return {
    NS3451_CATALOG,
    toIfcGuid,
    isValidIfcGuid,
    encodeStepString,
    decodeStepString,
    decimalToIfcDms,
    generateModularBuildingIFC,
    parseIFC,
    auditIFC,
    enhanceIFC,
    extractElementsSummary,
    generateSampleDirtyIFC,
    exportGLTF,
    exportCSVQuantities,
    getCadExportGuide
  };
});
