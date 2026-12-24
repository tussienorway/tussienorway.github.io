/* ============================================================================
   Lindal Modul — Regulerings- og Utnyttelsesmotor (js/regulation.js)
   Beregner konkret hva kunden kan bygge på sin adresse:
   - Scenario A: Bygge på eksisterende hus (Tilbygg / Påbygg / Anneks)
   - Scenario B: Ubebygd tomt (Nybygg)
   Kombinerer ekte tomtedata fra Kartverket/OSM (areal, eksisterende BYA,
   terrengfall, vei-avstand) med justerbare reguleringsprofiler og PBL § 29-4 /
   TEK17 / SAK10-regler.
   Fungerer både i nettleser (window.Regulation) og i Node.js (module.exports).
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Regulation = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PROFILES = {
    smahus: {
      id: 'smahus',
      label: 'Typisk reguleringsplan – frittliggende småhus (25 % BYA)',
      maxByaPct: 25,
      maxGesims: 6.5,
      maxMone: 8.5,
      maxFloors: 2,
      muaSqm: 175,
      parkingSpaces: 2,
      roofRule: 'Saltak (22°–38°) eller pulttak; flatt tak ofte tillatt på mindre tilbygg.',
      coastalZone: false
    },
    sentrum: {
      id: 'sentrum',
      label: 'Tettsted / fortettingssone (30 % BYA)',
      maxByaPct: 30,
      maxGesims: 7.0,
      maxMone: 9.0,
      maxFloors: 2,
      muaSqm: 120,
      parkingSpaces: 2,
      roofRule: 'Saltak, pulttak eller flatt tak innenfor regulerte byggehøyder.',
      coastalZone: false
    },
    kyst: {
      id: 'kyst',
      label: 'Kystnær sone / fritids- og småhusområde (20 % BYA)',
      maxByaPct: 20,
      maxGesims: 5.2,
      maxMone: 7.5,
      maxFloors: 2,
      muaSqm: 200,
      parkingSpaces: 2,
      roofRule: 'Saltak 25°–35°, dempede naturfarger og ikke-reflekterende takflater.',
      coastalZone: true
    },
    pbl_uregulert: {
      id: 'pbl_uregulert',
      label: 'PBL § 29-4 hovedregel / eldre åpen plan (30 % BYA, 8/9 m)',
      maxByaPct: 30,
      maxGesims: 8.0,
      maxMone: 9.0,
      maxFloors: 2,
      muaSqm: 150,
      parkingSpaces: 2,
      roofRule: 'Valgfri takform under PBL § 29-4 maks høyder (8,0 m gesims / 9,0 m møne), sjekk kommuneplan.',
      coastalZone: false
    }
  };

  function safeNum(v, fallback) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function detectProfileFromAddress(addressText) {
    const low = String(addressText || '').toLowerCase();
    if (/strand|kyst|sjø|sjo|brygge|holme|øy|oy| vik|sund/.test(low)) return 'kyst';
    if (/sentrum|torget|storgat|kirkegat|allé|alle/.test(low)) return 'sentrum';
    return 'smahus';
  }

  function evaluateFeasibility(input = {}) {
    const scenario = input.scenario === 'nybygg' ? 'nybygg' : 'tilbygg';
    const profileKey = PROFILES[input.profileId] ? input.profileId : detectProfileFromAddress(input.address);
    const baseProfile = PROFILES[profileKey];

    const rawPlot = safeNum(input.plotAreaSqm, NaN);
    if (!Number.isFinite(rawPlot) || rawPlot < 40 || rawPlot > 200000) {
      return {
        valid: false,
        error: 'Oppgi et gyldig tomteareal mellom 40 og 200 000 m².'
      };
    }

    const plotAreaSqm = Math.round(rawPlot);
    const maxByaPct = clamp(round1(safeNum(input.maxByaPct, baseProfile.maxByaPct)), 5, 100);
    const maxGesims = clamp(round1(safeNum(input.maxGesims, baseProfile.maxGesims)), 2.5, 15.0);
    const maxMone = Math.max(maxGesims, clamp(round1(safeNum(input.maxMone, baseProfile.maxMone)), 2.8, 18.0));
    const parkingSpaces = clamp(Math.round(safeNum(input.parkingSpaces, baseProfile.parkingSpaces)), 0, 8);
    const parkingByaSqm = parkingSpaces * 18; // TEK17 § 5-7: 18 m² per terrengplass

    const rawExisting = scenario === 'tilbygg' ? safeNum(input.existingByaSqm, 115) : safeNum(input.existingByaSqm, 0);
    if (rawExisting < 0 || rawExisting > plotAreaSqm) {
      return {
        valid: false,
        error: 'Eksisterende BYA må være mellom 0 m² og tomtearealet.'
      };
    }
    const existingByaSqm = Math.round(rawExisting);
    const terrainDropM = clamp(round1(Math.max(0, safeNum(input.terrainDropM, 1.0))), 0, 40);
    const roadDistM = safeNum(input.roadDistM, null);
    const coastalZone = typeof input.coastalZone === 'boolean' ? input.coastalZone : baseProfile.coastalZone;
    const habitable = input.habitable !== false;

    const maxAllowedByaSqm = Math.round((plotAreaSqm * maxByaPct) / 100);
    const usedTotalByaSqm = existingByaSqm + parkingByaSqm;
    const remainingByaSqm = Math.max(0, maxAllowedByaSqm - usedTotalByaSqm);
    const overUtilizedSqm = Math.max(0, usedTotalByaSqm - maxAllowedByaSqm);
    const usedByaPct = round1((usedTotalByaSqm / plotAreaSqm) * 100);

    const plannedFloors = scenario === 'tilbygg' ? clamp(Math.round(safeNum(input.floors, 1)), 1, 2) : clamp(Math.round(safeNum(input.floors, 2)), 1, 3);
    const estimatedMaxNewBraSqm = Math.round(remainingByaSqm * plannedFloors * 0.88);

    // PBL § 29-4 nabogrense
    const pblStandardSetbackM = round1(Math.max(4.0, maxGesims / 2));
    const minorExemptPossible = scenario === 'tilbygg' && !habitable && remainingByaSqm >= 15;

    // MUA-sjekk (minste uteoppholdsareal)
    const freeGroundAfterMaxBuildSqm = Math.max(0, plotAreaSqm - maxAllowedByaSqm);
    const muaOk = freeGroundAfterMaxBuildSqm >= baseProfile.muaSqm;

    // Lindal Modul anbefaling (moduler/elementer)
    let lindalFit = '';
    let suggestedPreset = 'enebolig';
    let suggestedModCount = 3;
    let suggestedModLen = 10.2;
    let suggestedFloors = 2;

    if (scenario === 'tilbygg') {
      if (remainingByaSqm <= 0) {
        lindalFit = 'Tomtas BYA på bakken er fullt utnyttet. Vurder Lindal påbygg i 2. etasje (prekapp/elementer løftet med kran gir 0 m² ny BYA!) eller søk dispensasjon med våre arkitekter.';
        suggestedPreset = 'anneks';
        suggestedModCount = 1;
        suggestedModLen = 7.2;
        suggestedFloors = 1;
      } else if (remainingByaSqm < 42) {
        lindalFit = `Plass til inntil ${remainingByaSqm} m² tilbygg/anneks — passer perfekt for 1 kompakt Lindal tilbyggsmodul eller ferdigkledde veggelementer (f.eks. ca. ${Math.min(remainingByaSqm, 36)} m² stue-/soveromsfløy).`;
        suggestedPreset = 'anneks';
        suggestedModCount = 1;
        suggestedModLen = clamp(round1(remainingByaSqm / 3.9), 6.0, 9.6);
        suggestedFloors = 1;
      } else if (remainingByaSqm < 85) {
        lindalFit = `God utvidelsesramme (${remainingByaSqm} m² rest-BYA) — gir plass til 1–2 komplette Lindal-moduler som tilbygg, generasjonsdel eller frittstående anneks.`;
        suggestedPreset = 'hytte';
        suggestedModCount = 2;
        suggestedModLen = clamp(round1((remainingByaSqm * 0.85) / (2 * 3.9)), 6.5, 10.2);
        suggestedFloors = 1;
      } else {
        lindalFit = `Romslig rest-BYA (${remainingByaSqm} m²) — gir mulighet for stort tilbygg i 1–2 etasjer, utleiedel eller dobbeltgarasje + tilbygg i Lindal element-/modulsystem.`;
        suggestedPreset = 'hytte';
        suggestedModCount = 2;
        suggestedModLen = 9.6;
        suggestedFloors = 1;
      }
    } else {
      if (remainingByaSqm < 65) {
        lindalFit = `Kompakt byggeområde (${remainingByaSqm} m² tilgjengelig BYA etter parkering) — anbefaler 2 moduler i 2 etasjer for å maksimere BRA innenfor fotavtrykket.`;
        suggestedPreset = 'hytte';
        suggestedModCount = 2;
        suggestedModLen = clamp(round1(remainingByaSqm / (2 * 3.6)), 6.5, 8.8);
        suggestedFloors = 2;
      } else if (remainingByaSqm < 135) {
        lindalFit = `Ideell enebolig-ramme (${remainingByaSqm} m² byggbar BYA) — gir plass til 3 Lindal-moduler × 2 etasjer (ca. ${Math.round(Math.min(remainingByaSqm, 119) * 2 * 0.88)} m² BRA).`;
        suggestedPreset = 'enebolig';
        suggestedModCount = 3;
        suggestedModLen = 10.2;
        suggestedFloors = 2;
      } else {
        lindalFit = `Stor utbyggingsramme (${remainingByaSqm} m² byggbar BYA) — passer for romslig enebolig (4 moduler) eller tomannsbolig (6 moduler) produsert på Grenstøl.`;
        suggestedPreset = 'stor';
        suggestedModCount = 4;
        suggestedModLen = 11.0;
        suggestedFloors = 2;
      }
    }

    // Viktige krav kunden må tenke på
    const requirements = [
      {
        key: 'bya',
        status: remainingByaSqm > 0 ? 'ok' : 'warn',
        title: scenario === 'tilbygg' ? 'Utnyttelsesgrad (Rest-BYA for tilbygg)' : 'Utnyttelsesgrad (Maks fotavtrykk BYA)',
        detail: remainingByaSqm > 0
          ? `Du har ca. ${remainingByaSqm} m² tilgjengelig BYA (av maks ${maxAllowedByaSqm} m² ved ${maxByaPct} %, fratrukket ${existingByaSqm} m² eksisterende bygg og ${parkingByaSqm} m² til ${parkingSpaces} p-plasser).`
          : `Eksisterende BYA + parkering (${usedTotalByaSqm} m²) bruker hele kvoten på ${maxAllowedByaSqm} m²${overUtilizedSqm > 0 ? ` (+${overUtilizedSqm} m² over)` : ''}. Påbygg i høyden øker ikke BYA.`
      },
      {
        key: 'heights',
        status: 'ok',
        title: `Byggehøyder: Maks gesims ${maxGesims.toFixed(1)} m · Maks møne ${maxMone.toFixed(1)} m`,
        detail: `Måles fra gjennomsnittlig planert terreng rundt bygget (TEK17 § 6-2). 1 etasje Lindal-modul trenger ca. 3,5 m gesims; 2 etasjer trenger ca. 6,4 m gesims.`
      },
      {
        key: 'setback',
        status: 'ok',
        title: `Avstand til nabogrense: Minst ${pblStandardSetbackM.toFixed(1)} m (PBL § 29-4)`,
        detail: minorExemptPossible
          ? 'Frittliggende bod/garasje under 50 m² uten varig opphold (maks 3,0 m gesims / 4,0 m møne) kan plasseres ned til 1,0 m fra nabogrense (SAK10 § 4-1).'
          : 'Minst halve gesimshøyden og aldri under 4,0 m for bolig/tilbygg til varig opphold, med mindre nabo gir skriftlig samtykke eller kommunen innvilger dispensasjon.'
      },
      {
        key: 'roof_mua',
        status: muaOk ? 'ok' : 'warn',
        title: `Takform & Uteoppholdsareal (MUA ≥ ${baseProfile.muaSqm} m²)`,
        detail: `${baseProfile.roofRule} Kvarstående ubebygd areal ved full BYA er ca. ${freeGroundAfterMaxBuildSqm} m² (bør ha sol kl. 15 ved vårjevndøgn).`
      },
      {
        key: 'terrain_fire',
        status: terrainDropM >= 2.2 || coastalZone ? 'warn' : 'ok',
        title: 'Terreng, brannkrav, kranadkomst og hensynssoner',
        detail: [
          terrainDropM >= 2.0
            ? `Terrengfall på ${terrainDropM.toFixed(1)} m tilsier sokkeletasje eller trappet fundament.`
            : `Moderat terrengfall (${terrainDropM.toFixed(1)} m) gir enkel ringmur / plate på mark.`,
          'Er avstand til nabobygg under 8,0 m kreves brannmotstand EI 30 / REI 30 (TEK17 § 11-6).',
          roadDistM != null && roadDistM > 35
            ? `Avstand til vei (${Math.round(roadDistM)} m) krever sjekk av kranrekkevidde — elementer/prekapp er et godt alternativ.`
            : 'Sjekk kranoppstilling, VA-ledninger i grunnen og byggegrense mot vei.',
          coastalZone ? 'OBS: Kystnær tomt — sjekk 100-metersbeltet langs sjø (PBL § 1-8) og stormflokote!' : ''
        ].filter(Boolean).join(' ')
      }
    ];

    // Søknadsplikt-oppsummering
    let permitSummary = 'Søknadspliktig tiltak med ansvarsrett (PBL § 20-3) — Lindal Modul Arkitekter kan stå som ansvarlig søker og prosjekterende.';
    if (coastalZone || remainingByaSqm <= 0) {
      permitSummary = 'Krever trolig dispensasjonssøknad (PBL kap. 19) eller omprosjektering til påbygg innenfor fotavtrykk — bør avklares med våre arkitekter i forhåndskonferanse.';
    } else if (scenario === 'tilbygg' && !habitable && remainingByaSqm >= 15) {
      permitSummary = 'Kan være unntatt søknadsplikt (SAK10 § 4-1) hvis frittliggende < 50 m² uten beboelse, eller søkes av tiltakshaver selv (PBL § 20-4) ved tilbygg < 50 m².';
    } else if (scenario === 'tilbygg' && remainingByaSqm <= 50) {
      permitSummary = 'Tilbygg inntil 50 m² BYA innenfor reguleringsplan kan ofte søkes uten ansvarsrett (PBL § 20-4), men fagmessige tegninger og nabovarsel kreves.';
    }

    return {
      valid: true,
      scenario,
      scenarioLabel: scenario === 'tilbygg' ? 'Bygge på eksisterende hus (Tilbygg / Anneks)' : 'Ubebygd tomt (Nybygg)',
      profileId: profileKey,
      profileLabel: baseProfile.label,
      plotAreaSqm,
      existingByaSqm,
      parkingSpaces,
      parkingByaSqm,
      maxByaPct,
      maxAllowedByaSqm,
      usedTotalByaSqm,
      usedByaPct,
      remainingByaSqm,
      overUtilizedSqm,
      estimatedMaxNewBraSqm,
      maxGesims,
      maxMone,
      pblStandardSetbackM,
      muaSqm: baseProfile.muaSqm,
      terrainDropM,
      coastalZone,
      permitSummary,
      lindalFit,
      suggestedConfig: {
        preset: suggestedPreset,
        modCount: suggestedModCount,
        modLen: suggestedModLen,
        modWidth: 3.9,
        floors: suggestedFloors
      },
      requirements
    };
  }

  /* ---------- NS 3940:2023 Arealoppsplitting ---------- */
  function evaluateNs3940(input = {}) {
    const footprint = Math.max(0, safeNum(input.footprintSqm, 0));
    const floors = clamp(Math.round(safeNum(input.floors, 1)), 1, 4);
    const braI = Math.round(footprint * floors * 0.88);
    const braE = Math.round(Math.max(0, safeNum(input.externalStorageSqm, 0)));
    const braB = Math.round(Math.max(0, safeNum(input.glazedBalconySqm, 0)));
    const tba = Math.round(Math.max(0, safeNum(input.terraceSqm, 0)));
    return {
      standard: 'NS 3940:2023',
      braI,
      braE,
      braB,
      tba,
      sumBra: braI + braE + braB
    };
  }

  /* ---------- TEK17 § 6-2 Gesims/Møne mot gjennomsnittlig planert terreng ---------- */
  function evaluateTek17Height(input = {}) {
    const samples = (Array.isArray(input.terrainSamples) ? input.terrainSamples : [])
      .map(Number).filter(Number.isFinite);
    const avgTerrainMoh = samples.length
      ? round1(samples.reduce((a, b) => a + b, 0) / samples.length)
      : 0;
    const plinthMoh = safeNum(input.plinthMoh, avgTerrainMoh);
    const gesimsM = Math.max(0, safeNum(input.gesimsM, 6.4));
    const moneM = Math.max(gesimsM, safeNum(input.moneM, 8.3));
    const maxGesims = Math.max(2.5, safeNum(input.maxGesims, 8.0));
    const maxMone = Math.max(maxGesims, safeNum(input.maxMone, 9.0));
    const plinthOffset = plinthMoh - avgTerrainMoh;
    const effectiveGesimsM = round1(plinthOffset + gesimsM);
    const effectiveMoneM = round1(plinthOffset + moneM);
    return {
      avgTerrainMoh,
      plinthMoh: round1(plinthMoh),
      effectiveGesimsM,
      effectiveMoneM,
      maxGesims,
      maxMone,
      gesimsOk: effectiveGesimsM <= maxGesims,
      moneOk: effectiveMoneM <= maxMone,
      compliant: effectiveGesimsM <= maxGesims && effectiveMoneM <= maxMone
    };
  }

  /* ---------- TEK17 § 13-7 Dagslys (forenklet metode Ag >= 0.07 * A / LT) ---------- */
  function evaluateDaylight(input = {}) {
    const lt = clamp(safeNum(input.lt, 0.68), 0.3, 0.9);
    const horizonAngleDeg = clamp(safeNum(input.horizonAngleDeg, 20), 0, 89);
    const horizonOk = horizonAngleDeg < 45;
    const rawRooms = Array.isArray(input.rooms) ? input.rooms : [];
    const rooms = rawRooms.map((r) => {
      const area = Math.max(1, safeNum(r?.area, 12));
      const actualGlassM2 = round1(Math.max(0, safeNum(r?.windowAreaM2, 0)));
      const requiredGlassM2 = Math.round(((0.07 * area) / lt) * 100) / 100;
      const compliant = horizonOk && actualGlassM2 >= requiredGlassM2;
      return {
        name: String(r?.name || 'Rom'),
        floor: Number(r?.floor) === 2 ? 2 : 1,
        area,
        actualGlassM2,
        requiredGlassM2,
        deficitM2: round1(Math.max(0, requiredGlassM2 - actualGlassM2)),
        compliant
      };
    });
    return {
      lt,
      horizonAngleDeg,
      horizonOk,
      rooms,
      allCompliant: horizonOk && rooms.every(r => r.compliant)
    };
  }

  /* ---------- Forskrift om bruk av kjøretøy kap. 5 + Kranrekkevidde ---------- */
  function evaluateTransportAndCrane(input = {}) {
    const w = clamp(safeNum(input.moduleWidthM, 3.9), 2.0, 5.5);
    const roadDistM = Math.max(0, safeNum(input.roadDistM, 15));
    const slopeM = Math.max(0, safeNum(input.slopeM, 1.0));

    let transportClass = 'normal';
    let transportLabel = 'Normaltransport (≤ 2,55 m) — ingen spesialtillatelse';
    if (w > 3.5) {
      transportClass = 'police_review';
      transportLabel = `Bred last (${w.toFixed(2)} m > 3,50 m) — krever dispensasjon, følgebil og vurdering av politieskorte/vegstandard`;
    } else if (w > 3.0) {
      transportClass = 'escort';
      transportLabel = `Bred last (${w.toFixed(2)} m > 3,00 m) — krever dispensasjon og følgebil («Bred last»)`;
    } else if (w > 2.55) {
      transportClass = 'permit';
      transportLabel = `Spesialtransport (${w.toFixed(2)} m > 2,55 m) — krever dispensasjon${w > 2.6 ? ' og gult varsellys' : ''}`;
    }

    let recommendedDelivery = 'Komplette moduler';
    let craneNote = `Kranrekkevidde ca. ${Math.round(roadDistM + 6)} m fra veg — standard mobilkran kan løfte moduler rett på såle.`;
    if (roadDistM > 38 || slopeM >= 3.2) {
      recommendedDelivery = 'Elementer ferdig kledd (eller Prekapp ved bratt adkomst)';
      craneNote = `Avstand til veg (${Math.round(roadDistM)} m) / terrengfall (${slopeM.toFixed(1)} m) gir tungt modul-løft — ferdigkledde elementer er mest kostnadseffektivt.`;
    } else if (roadDistM > 24) {
      recommendedDelivery = 'Komplette moduler (med større mobilkran) eller Elementer ferdig kledd';
      craneNote = `Beregnet løfteradius ca. ${Math.round(roadDistM + 6)} m — verifiser oppstillingsplass og støttelabber for mobilkran.`;
    }

    return {
      moduleWidthM: w,
      roadDistM: round1(roadDistM),
      slopeM: round1(slopeM),
      transportClass,
      transportLabel,
      recommendedDelivery,
      craneNote
    };
  }

  /* ---------- PBL § 29-4 Nabovarsel, Nabosamtykke & Dispensasjonsutkast ---------- */
  function generateNeighborDocs(input = {}) {
    const addr = String(input.address || 'Adresse');
    const gnrBnr = String(input.gnrBnr || '–');
    const p = input.proposal || {};
    const distTxt = Number(p.minDistM ?? 4.0).toFixed(1).replace('.', ',');
    const gesimsTxt = Number(p.gesimsM ?? 6.4).toFixed(1).replace('.', ',');
    const moneTxt = Number(p.moneM ?? 8.3).toFixed(1).replace('.', ',');
    const byaTxt = Math.round(safeNum(p.footprintSqm, 110));
    const roofTxt = String(p.roof || 'saltak');
    const naboListe = (Array.isArray(input.neighbours) ? input.neighbours : [])
      .slice(0, 8)
      .map(n => `gnr/bnr ${n.tekst}${n.meter != null ? ` (${Math.round(n.meter)} m)` : ''}`)
      .join(', ') || 'nærmeste berørte naboer i matrikkelen';

    const nabovarsel = [
      `REDEGJØRELSE TIL NABOVARSEL (PBL § 21-3)`,
      `Eiendom: ${addr} (gnr/bnr ${gnrBnr})`,
      `Varslede naboeiendommer: ${naboListe}`,
      ``,
      `Tiltaket gjelder oppføring av Lindal Modul-bygg med fotavtrykk ca. ${byaTxt} m² BYA, ${roofTxt}, gesimshøyde ${gesimsTxt} m og mønehøyde ${moneTxt} m over gjennomsnittlig planert terreng.`,
      `Minste avstand til nabogrense er målt til ${distTxt} m. Merknadsfrist er 14 dager fra mottatt eNabovarsel via Altinn.`
    ].join('\n');

    const samtykke = [
      `ERKLÆRING OM NABOSAMTYKKE ETTER PBL § 29-4 TREDJE LEDD BOKSTAV A`,
      `Undertegnede hjemmelshaver(e) til naboeiendom (gnr/bnr: ______________) samtykker herved til at tiltakshaver på ${addr} (gnr/bnr ${gnrBnr}) kan plassere omsøkt bygg/tilbygg (gesims ${gesimsTxt} m / møne ${moneTxt} m) inntil ${distTxt} m fra vår felles eiendomsgrense.`,
      ``,
      `Sted / Dato: ______________________   Signatur(er): ______________________`
    ].join('\n');

    const dispensasjon = [
      `UTKAST TIL SØKNAD OM DISPENSASJON (PBL § 19-2)`,
      `Eiendom: ${addr} (gnr/bnr ${gnrBnr})`,
      ``,
      `1. Hensynene bak bestemmelsen: Avstand/utnyttelse (${distTxt} m til grense, ${byaTxt} m² BYA) vurderes uten å vesentlig tilsidesette lys, luft, utsikt eller brannvern (EI 30 ivaretas).`,
      `2. Fordeler klart større enn ulemper: Valgt plassering gir optimal terrengtilpasning, minst mulig sprenging/fylling og best mulig sol- og uteoppholdsareal uten sjenanse for nabo.`
    ].join('\n');

    return { nabovarsel, samtykke, dispensasjon };
  }

  return {
    PROFILES,
    detectProfileFromAddress,
    evaluateFeasibility,
    evaluateNs3940,
    evaluateTek17Height,
    evaluateDaylight,
    evaluateTransportAndCrane,
    generateNeighborDocs
  };
});
