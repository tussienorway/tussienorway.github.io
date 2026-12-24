(() => {
  'use strict';

  const CASES = {
    grimstad: {
      id: 'grimstad',
      label: 'Grimstad – eksisterende enebolig, enkel utvidelse',
      source: 'Syntetisk case · Grimstad kommune',
      gnrBnr: '42/118',
      planYear: 2016,
      planNote: 'Nyere reguleringsplan (2016), tydelige BYA- og høydekrav.',
      lotArea: 780,
      maxByaPct: 25,
      existingHouseBya: 118,
      parkingBya: 36,
      maxGesims: 6.0,
      maxMone: 8.5,
      maxFloors: 2,
      allowedRoofs: ['saltak', 'pulttak', 'flatt'],
      roadDist: 8.5,
      terrainDrop: 0.9,
      coastalZone: false,
      outdatedUGrad: false,
      defaultMode: 'tilbygg',
      defaults: { bya: 35, floors: 1, gesims: 3.2, mone: 4.4, dist: 4.5, roof: 'saltak', habitable: true }
    },
    arendal: {
      id: 'arendal',
      label: 'Arendal – ubebygd skråtomt, nybygg',
      source: 'Syntetisk case · Arendal kommune',
      gnrBnr: '108/44',
      planYear: 2019,
      planNote: 'Reguleringsplan (2019), krav om saltak, maks 2 etasjer.',
      lotArea: 920,
      maxByaPct: 30,
      existingHouseBya: 0,
      parkingBya: 36,
      maxGesims: 6.5,
      maxMone: 8.5,
      maxFloors: 2,
      allowedRoofs: ['saltak'],
      roadDist: 15.0,
      terrainDrop: 3.4,
      coastalZone: false,
      outdatedUGrad: false,
      defaultMode: 'nybygg',
      defaults: { bya: 135, floors: 2, gesims: 5.8, mone: 8.1, dist: 4.0, roof: 'saltak', habitable: true }
    },
    tvedestrand: {
      id: 'tvedestrand',
      label: 'Tvedestrand – eldre reguleringsplan fra 1979 i kystnær sone',
      source: 'Syntetisk case · Tvedestrand kommune',
      gnrBnr: '17/9',
      planYear: 1979,
      planNote: 'Utdatert U-grad fra 1979, uklare høydebestemmelser, nær 100-metersbeltet langs sjø.',
      lotArea: 860,
      maxByaPct: 22,
      existingHouseBya: 95,
      parkingBya: 36,
      maxGesims: 5.5,
      maxMone: 7.5,
      maxFloors: 2,
      allowedRoofs: ['saltak'],
      roadDist: 22.0,
      terrainDrop: 2.6,
      coastalZone: true,
      outdatedUGrad: true,
      defaultMode: 'tilbygg',
      defaults: { bya: 42, floors: 1, gesims: 3.6, mone: 5.2, dist: 4.0, roof: 'saltak', habitable: true }
    }
  };

  let activeLot = { ...CASES.grimstad };
  let activeMode = activeLot.defaultMode;

  const els = {
    caseBtns: document.querySelectorAll('.case-btn'),
    modeBtns: document.querySelectorAll('.mode-btn'),
    addrInput: document.getElementById('jevAddrInput'),
    addrSuggestions: document.getElementById('jevAddrSuggestions'),
    addrStatus: document.getElementById('jevAddrStatus'),
    inpBya: document.getElementById('inpBya'),
    inpFloors: document.getElementById('inpFloors'),
    inpGesims: document.getElementById('inpGesims'),
    inpMone: document.getElementById('inpMone'),
    inpDist: document.getElementById('inpDist'),
    inpRoof: document.getElementById('inpRoof'),
    inpHabitable: document.getElementById('inpHabitable'),
    valBya: document.getElementById('valBya'),
    valFloors: document.getElementById('valFloors'),
    valGesims: document.getElementById('valGesims'),
    valMone: document.getElementById('valMone'),
    valDist: document.getElementById('valDist'),
    panelATable: document.getElementById('panelATable'),
    escBanner: document.getElementById('escBanner'),
    panelBContent: document.getElementById('panelBContent'),
    apiReqPre: document.getElementById('apiReqPre'),
    apiResPre: document.getElementById('apiResPre'),
    arkitektBrief: document.getElementById('arkitektBrief'),
    copyBriefBtn: document.getElementById('copyBriefBtn'),
    copyStatus: document.getElementById('copyStatus'),
    inpModW: document.getElementById('inpModW'),
    valModW: document.getElementById('valModW'),
    ns3940Summary: document.getElementById('ns3940Summary'),
    transportSummary: document.getElementById('transportSummary'),
    neighborDocPreview: document.getElementById('neighborDocPreview'),
    copyNeighborDocBtn: document.getElementById('copyNeighborDocBtn'),
    copyNeighborStatus: document.getElementById('copyNeighborStatus'),
    projectSyncSummary: document.getElementById('jevProjectSyncSummary'),
    btnLoadStore: document.getElementById('btnJevLoadProjectStore'),
    btnSaveStore: document.getElementById('btnJevSaveProjectStore'),
    linkToStudio: document.getElementById('linkJevToStudio')
  };

  let jevUserInteracted = false;
  let applyingStore = false;
  let lastComputed = null;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function getUserInput() {
    return {
      mode: activeMode,
      bya: Number(els.inpBya.value),
      floors: Number(els.inpFloors.value),
      gesims: Number(els.inpGesims.value),
      mone: Number(els.inpMone.value),
      dist: Number(els.inpDist.value),
      roof: els.inpRoof.value,
      habitable: els.inpHabitable.checked
    };
  }

  function syncLabels(u) {
    els.valBya.textContent = `${u.bya} m²`;
    els.valFloors.textContent = `${u.floors}`;
    els.valGesims.textContent = `${u.gesims.toFixed(1)} m`;
    els.valMone.textContent = `${u.mone.toFixed(1)} m`;
    els.valDist.textContent = `${u.dist.toFixed(1)} m`;
  }

  function computeDeterministic(lot, u) {
    const maxByaSqm = Math.round(lot.lotArea * (lot.maxByaPct / 100));
    const usedBya = (u.mode === 'tilbygg' ? lot.existingHouseBya : 0) + lot.parkingBya;
    const remainingBya = maxByaSqm - usedBya;
    const afterProjectBya = remainingBya - u.bya;
    const estBra = Math.round(u.bya * u.floors * 0.9);
    const pblMinDist = round1(Math.max(4.0, u.gesims / 2));

    let terrainClass = 'Flat / lett skråning';
    if (lot.terrainDrop >= 2.5) terrainClass = 'Skråtomt (peker mot sokkeletasje)';
    else if (lot.terrainDrop >= 1.5) terrainClass = 'Moderat fall';

    return {
      maxByaSqm,
      usedBya,
      remainingBya,
      afterProjectBya,
      estBra,
      pblMinDist,
      terrainClass,
      byaOk: afterProjectBya >= 0,
      gesimsOk: u.gesims <= lot.maxGesims,
      moneOk: u.mone <= lot.maxMone,
      floorsOk: u.floors <= lot.maxFloors,
      roofOk: lot.allowedRoofs.includes(u.roof),
      distOk: u.dist >= pblMinDist
    };
  }

  function simulateJev(lot, u, det) {
    const violations = [];
    if (!det.byaOk) violations.push('BYA overstiger maks');
    if (!det.gesimsOk) violations.push('Gesimshøyde overstiger maks');
    if (!det.moneOk) violations.push('Mønehøyde overstiger maks');
    if (!det.floorsOk) violations.push('Etasjetall overstiger maks');
    if (!det.roofOk) violations.push('Takform avviker fra plan');
    if (!det.distOk) violations.push('Avstand til nabo under PBL § 29-4');

    // Dispensasjonsrisiko (0-100)
    let dispRisk = 8;
    if (!det.byaOk) dispRisk += 38;
    if (!det.gesimsOk || !det.moneOk) dispRisk += 30;
    if (!det.roofOk) dispRisk += 22;
    if (!det.distOk) dispRisk += 32;
    if (!det.floorsOk) dispRisk += 25;
    if (lot.coastalZone) dispRisk += 26;
    if (lot.outdatedUGrad) dispRisk += 14;
    dispRisk = clamp(Math.round(dispRisk), 4, 96);

    // Søknadsplikt (SAK10 § 4-1 a: frittliggende <=50 m2 m/ 3m/4m høyde, eller § 4-1 b: tilbygg <=15 m2 uten varig opphold)
    let permit = 'soknadspliktig_med_ansvarsrett';
    if (violations.length > 0 || lot.coastalZone) {
      permit = 'krever_dispensasjon';
    } else if (
      u.mode === 'tilbygg' &&
      !u.habitable &&
      det.distOk &&
      (u.bya <= 15 || (u.bya <= 50 && u.gesims <= 3.0 && u.mone <= 4.0))
    ) {
      permit = 'unntatt_soknadsplikt';
    } else if (u.mode === 'tilbygg' && u.bya <= 50 && det.distOk && det.byaOk) {
      permit = 'soknadspliktig_uten_ansvarsrett';
    }

    // Leveranseform
    const delivery = (lot.roadDist <= 14 && lot.terrainDrop < 2.5)
      ? 'Komplette moduler'
      : 'Elementer (pga. vei-avstand / terrengfall)';

    // Konfidens
    let confidence = 0.91;
    if (lot.outdatedUGrad) confidence -= 0.21;
    if (lot.coastalZone) confidence -= 0.12;
    if (violations.length === 1) confidence -= 0.08;
    if (violations.length >= 2) confidence -= 0.15;
    if (lot.id === 'tvedestrand' && u.bya === 42) confidence = 0.58;
    confidence = round2(clamp(confidence, 0.42, 0.96));

    const needsEscalation = confidence < 0.75 || dispRisk > 60;
    const latencyMs = 115 + (violations.length * 24) + (lot.coastalZone ? 40 : 0);

    const permitProbs = {
      unntatt_soknadsplikt: permit === 'unntatt_soknadsplikt' ? 0.82 : 0.05,
      soknadspliktig_uten_ansvarsrett: permit === 'soknadspliktig_uten_ansvarsrett' ? 0.79 : 0.12,
      soknadspliktig_med_ansvarsrett: permit === 'soknadspliktig_med_ansvarsrett' ? 0.86 : 0.18,
      krever_dispensasjon: permit === 'krever_dispensasjon' ? 0.84 : 0.08
    };

    const requestJson = {
      model: 'jev-1.14.0',
      state: {
        source: lot.source,
        gnr_bnr: lot.gnrBnr,
        plan_year: lot.planYear,
        lot_area_sqm: lot.lotArea,
        max_bya_pct: lot.maxByaPct,
        remaining_bya_sqm: det.remainingBya,
        terrain_drop_m: lot.terrainDrop,
        road_distance_m: lot.roadDist,
        coastal_zone: lot.coastalZone,
        proposal: {
          mode: u.mode,
          bya_sqm: u.bya,
          floors: u.floors,
          gesims_m: u.gesims,
          mone_m: u.mone,
          roof_type: u.roof,
          neighbor_distance_m: u.dist,
          habitable: u.habitable
        }
      },
      questions: [
        { id: 'permit_type', type: 'choice', options: Object.keys(permitProbs) },
        { id: 'size_compliant', type: 'noul' },
        { id: 'height_compliant', type: 'noul' },
        { id: 'dispensation_risk', type: 'score', scale: '0-100' },
        { id: 'delivery_method', type: 'choice', options: ['Komplette moduler', 'Elementer'] }
      ]
    };

    const responseJson = {
      model: 'jev-1.14.0',
      simulated: true,
      latency_ms: latencyMs,
      confidence,
      escalate_to_architect: needsEscalation,
      answers: {
        permit_type: { choice: permit, probabilities: permitProbs },
        size_compliant: { value: det.byaOk ? 'yes' : 'no', probability: det.byaOk ? 0.95 : 0.93 },
        height_compliant: { value: (det.gesimsOk && det.moneOk) ? 'yes' : 'no', probability: (det.gesimsOk && det.moneOk) ? 0.92 : 0.91 },
        dispensation_risk: { score: dispRisk },
        delivery_method: { choice: delivery.startsWith('Komplette') ? 'Komplette moduler' : 'Elementer', probability: 0.87 }
      }
    };

    return {
      permit,
      dispRisk,
      delivery,
      confidence,
      needsEscalation,
      violations,
      requestJson,
      responseJson
    };
  }

  function renderPanelA(lot, u, det) {
    const rows = [
      ['Tomteareal', `${lot.lotArea} m²`],
      [`Regulert maks BYA (${lot.maxByaPct} %)`, `${det.maxByaSqm} m²`],
      ['Eksisterende BYA + p-plass', `${det.usedBya} m²`],
      ['Gjenstående byggbart areal', `${det.remainingBya} m²`],
      ['Rest-BYA etter tiltak', `${det.afterProjectBya} m² ${det.byaOk ? '✓' : '⚠'}`],
      ['Estimert BRA', `${det.estBra} m²`],
      ['Gesims / Møne (maks)', `${u.gesims.toFixed(1)} / ${u.mone.toFixed(1)} m (${lot.maxGesims}/${lot.maxMone} m)`],
      ['PBL § 29-4 minsteavstand', `${det.pblMinDist.toFixed(1)} m (valgt ${u.dist.toFixed(1)} m)`],
      ['Terrengklasse', `${det.terrainClass} (${lot.terrainDrop.toFixed(1)} m fall)`]
    ];
    els.panelATable.innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
  }

  function renderProbBar(label, valueText, pct, tone) {
    return `
      <div class="prob-block">
        <div class="prob-head"><span>${label}</span><span>${valueText}</span></div>
        <div class="prob-bar-bg"><div class="prob-bar-fill ${tone}" style="width:${clamp(pct, 0, 100)}%"></div></div>
      </div>
    `;
  }

  function renderPanelB(det, jev) {
    if (jev.needsEscalation) {
      els.escBanner.classList.add('show');
      els.escBanner.innerHTML = `<strong>⚠ Arkitekt-eskalering aktivert:</strong> Konfidens er <code>${jev.confidence}</code> (&lt; 0.75) eller dispensasjonsrisiko er <code>${jev.dispRisk}%</code> (&gt; 60 %). Jev gjetter ikke videre – saken sendes til arkitekt for manuell avklaring.`;
    } else {
      els.escBanner.classList.remove('show');
      els.escBanner.innerHTML = '';
    }

    const permitLabels = {
      unntatt_soknadsplikt: 'Unntatt søknadsplikt (SAK10 § 4-1)',
      soknadspliktig_uten_ansvarsrett: 'Søknadspliktig uten ansvarsrett',
      soknadspliktig_med_ansvarsrett: 'Søknadspliktig med ansvarsrett',
      krever_dispensasjon: 'Krever dispensasjon / avklaring'
    };

    const confPct = Math.round(jev.confidence * 100);
    const confTone = jev.confidence >= 0.75 ? 'ok' : 'danger';
    const dispTone = jev.dispRisk > 60 ? 'danger' : (jev.dispRisk > 30 ? 'warn' : 'ok');

    els.panelBContent.innerHTML = [
      renderProbBar('Jev-konfidens (terskel 0.75)', `${jev.confidence} (${confPct}%)`, confPct, confTone),
      renderProbBar('Dispensasjonsrisiko (score)', `${jev.dispRisk} %`, jev.dispRisk, dispTone),
      `<div class="prob-block">
        <div class="prob-head"><span>Søknadsplikt</span><span>${permitLabels[jev.permit]}</span></div>
      </div>`,
      `<div class="prob-block">
        <div class="prob-head"><span>Regelstatus</span><span>${jev.violations.length ? jev.violations.join(', ') : 'Innenfor plan & PBL § 29-4 ✓'}</span></div>
      </div>`,
      `<div class="prob-block">
        <div class="prob-head"><span>Anbefalt leveranseform</span><span>${jev.delivery}</span></div>
      </div>`
    ].join('');
  }

  function renderBrief(lot, u, det, jev) {
    const manualChecks = [];
    if (lot.outdatedUGrad) manualChecks.push('- Kontrollere eldre reguleringsplan (U-grad fra ' + lot.planYear + ') mot dagens kommuneplan.');
    if (lot.coastalZone) manualChecks.push('- Vurdere 100-metersbeltet langs sjø / strandsonedispensasjon.');
    if (!det.byaOk) manualChecks.push('- Redusere grunnflate eller søke dispensasjon for overskridelse av BYA.');
    if (!det.distOk) manualChecks.push('- Avklare nabosamtykke eller flytte tiltak for å møte PBL § 29-4.');
    if (lot.terrainDrop >= 2.5) manualChecks.push('- Vurdere sokkeletasje og krantilkomst for moduler/elementer.');
    if (!manualChecks.length) manualChecks.push('- Standard prosjektering og nabovarsling etter valgt søknadsform.');

    els.arkitektBrief.value = [
      `ARKITEKT-BRIEF · LINDAL MODUL (Morten Birkedal / Ole Einar Johnsen)`,
      `Tomt: ${lot.label} (gnr/bnr ${lot.gnrBnr})`,
      `Modus: ${u.mode === 'tilbygg' ? 'Tilbygg / Anneks' : 'Nybygg på ubebygd tomt'}`,
      `Tomteareal: ${lot.lotArea} m² | Maks BYA: ${det.maxByaSqm} m² (${lot.maxByaPct} %) | Rest-BYA før tiltak: ${det.remainingBya} m²`,
      `Ønsket tiltak: ${u.bya} m² BYA, ${u.floors} etg, gesims ${u.gesims.toFixed(1)} m, møne ${u.mone.toFixed(1)} m, takform: ${u.roof}, naboavstand: ${u.dist.toFixed(1)} m`,
      `Jev-konfidens: ${jev.confidence} | Dispensasjonsrisiko: ${jev.dispRisk}% | Eskalering: ${jev.needsEscalation ? 'JA' : 'NEI'}`,
      `Anbefalt leveranse: ${jev.delivery}`,
      ``,
      `Arkitekt må sjekke manuelt:`,
      ...manualChecks
    ].join('\n');
  }

  function renderProTools(lot, u, det) {
    if (typeof Regulation === 'undefined') return;
    if (els.ns3940Summary && Regulation.evaluateNs3940) {
      const ns = Regulation.evaluateNs3940({ footprintSqm: u.bya, floors: u.floors });
      els.ns3940Summary.innerHTML = [
        ['BRA-i (internt bruksareal)', `${ns.braI} m²`],
        ['BRA-e (eksternt / bod)', `${ns.braE} m²`],
        ['BRA-b (innglasset balkong)', `${ns.braB} m²`],
        ['Totalt BRA (NS 3940:2023)', `${ns.sumBra} m²`],
        ['TBA (terrasse-/balkongareal)', `${ns.tba} m²`]
      ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
    }
    if (els.transportSummary && Regulation.evaluateTransportAndCrane) {
      const modW = els.inpModW ? Number(els.inpModW.value) : 3.9;
      if (els.valModW) els.valModW.textContent = `${modW.toFixed(2)} m`;
      const tr = Regulation.evaluateTransportAndCrane({
        moduleWidthM: modW,
        roadDistM: lot.roadDist,
        slopeM: lot.terrainDrop,
        floors: u.floors
      });
      els.transportSummary.innerHTML = `
        <p style="margin:0 0 6px"><strong>${tr.transportLabel}</strong></p>
        <p style="margin:0 0 6px">${tr.craneNote}</p>
        <p style="margin:0;color:#52525b"><strong>Anbefaling:</strong> ${tr.recommendedDelivery}</p>
      `;
    }
    if (els.neighborDocPreview && Regulation.generateNeighborDocs) {
      const docs = Regulation.generateNeighborDocs({
        address: lot.label,
        gnrBnr: lot.gnrBnr,
        proposal: {
          footprintSqm: u.bya,
          floors: u.floors,
          gesimsM: u.gesims,
          moneM: u.mone,
          roof: u.roof,
          minDistM: u.dist,
          reqDistM: det.pblMinDist
        }
      });
      els.neighborDocPreview.value = u.dist < det.pblMinDist
        ? `${docs.samtykke}\n\n---\n\n${docs.dispensasjon}`
        : docs.nabovarsel;
    }
  }

  function refreshProjectSyncBar() {
    if (typeof ProjectStore === 'undefined') return;
    const saved = ProjectStore.hasSaved();
    const activeData = saved.exists && saved.data ? saved.data : null;
    if (els.projectSyncSummary) {
      if (activeData && (saved.userModified || activeData.updatedAt)) {
        els.projectSyncSummary.textContent = `Aktivt prosjekt: ${ProjectStore.formatSummary(activeData)}${activeData.sourcePage ? ' (fra ' + activeData.sourcePage + ')' : ''}`;
      } else {
        els.projectSyncSummary.textContent = 'Ingen lagret prosjektstatus i ProjectStore ennå — dine valg lagres automatisk når du endrer.';
      }
    }
    if (els.linkToStudio) {
      els.linkToStudio.href = activeData ? ProjectStore.encodeShareUrl(activeData, 'studio.html') : 'studio.html';
    }
  }

  function saveToProjectStore(opts = {}) {
    if (applyingStore || typeof ProjectStore === 'undefined') return null;
    const u = getUserInput();
    const modW = els.inpModW ? Number(els.inpModW.value) : 3.9;
    const cur = ProjectStore.load({ hash: '' });
    const modLen = activeLot.modLen || cur?.building?.modLen || 10.2;
    const modCount = clamp(Math.round(u.bya / Math.max(8, modW * modLen)), 1, 12);
    const roof = u.roof === 'pulttak' ? 'pult' : u.roof;
    const addrPayload = activeLot.addressMeta ? { ...activeLot.addressMeta } : undefined;
    const saved = ProjectStore.save({
      ...(addrPayload ? { address: addrPayload } : {}),
      plotAreaSqm: activeLot.lotArea,
      scenario: activeMode,
      profileId: activeLot.coastalZone ? 'kyst' : cur.profileId,
      existingByaSqm: activeMode === 'tilbygg' ? activeLot.existingHouseBya : 0,
      maxByaPct: activeLot.maxByaPct,
      parkingSpaces: Math.round((activeLot.parkingBya || 36) / 18),
      maxGesims: activeLot.maxGesims,
      maxMone: activeLot.maxMone,
      habitable: u.habitable,
      building: {
        modCount,
        modLen,
        modWidth: modW,
        floors: u.floors,
        roof
      },
      jevSummary: lastComputed ? {
        mode: activeMode,
        bya: u.bya,
        floors: u.floors,
        gesims: u.gesims,
        mone: u.mone,
        dist: u.dist,
        roof: u.roof,
        habitable: u.habitable,
        confidence: lastComputed.jev.confidence,
        dispRisk: lastComputed.jev.dispRisk,
        permit: lastComputed.jev.permit,
        delivery: lastComputed.jev.delivery
      } : undefined
    }, { sourcePage: 'jev', userModified: true, silent: Boolean(opts.silent) });
    refreshProjectSyncBar();
    return saved;
  }

  function applyProjectStoreState(shared, opts = {}) {
    if (!shared) return false;
    applyingStore = true;
    try {
      els.caseBtns.forEach(b => b.classList.remove('active'));
      const modCount = shared.building?.modCount || 3;
      const modW = shared.building?.modWidth || 3.9;
      const modLen = shared.building?.modLen || 10.2;
      const floors = clamp(shared.building?.floors || 2, 1, 3);
      const calcBya = clamp(Math.round(modCount * modW * modLen), 10, 240);
      const gesims = round1(clamp(floors * 2.9 + 0.6, 2.2, 9.5));
      const mone = round1(clamp(gesims + 1.9, gesims, 11.5));
      if (els.inpModW) els.inpModW.value = String(clamp(modW, 2.4, 4.5));

      const addrLabel = shared.projectName || (shared.address?.text ? `${shared.address.text}${shared.address.kommune ? ', ' + shared.address.kommune : ''}` : 'Prosjekt fra ProjectStore');
      applyLot({
        id: 'project-store',
        label: addrLabel,
        source: opts.sourceLabel || 'Delt prosjekt (ProjectStore)',
        gnrBnr: shared.address?.gnrBnr || '–',
        planYear: 2020,
        planNote: 'Hentet fra delt ProjectStore-tilstand.',
        lotArea: shared.plotAreaSqm || 820,
        maxByaPct: shared.maxByaPct || 25,
        existingHouseBya: shared.scenario === 'tilbygg' ? (shared.existingByaSqm ?? 115) : 0,
        parkingBya: (shared.parkingSpaces ?? 2) * 18,
        maxGesims: shared.maxGesims || 6.5,
        maxMone: shared.maxMone || 8.5,
        maxFloors: 2,
        allowedRoofs: ['saltak', 'pulttak', 'flatt'],
        roadDist: 12.0,
        terrainDrop: 1.5,
        coastalZone: shared.profileId === 'kyst',
        outdatedUGrad: false,
        modLen,
        addressMeta: shared.address ? { ...shared.address } : null,
        defaultMode: shared.scenario || 'tilbygg',
        defaults: {
          bya: calcBya,
          floors,
          gesims,
          mone,
          dist: 4.5,
          roof: shared.building?.roof === 'pult' ? 'pulttak' : (shared.building?.roof || 'saltak'),
          habitable: shared.habitable !== false
        }
      });
      return true;
    } finally {
      applyingStore = false;
      refreshProjectSyncBar();
    }
  }

  function updateAll() {
    const u = getUserInput();
    syncLabels(u);
    const det = computeDeterministic(activeLot, u);
    const jev = simulateJev(activeLot, u, det);
    lastComputed = { u, det, jev };
    renderPanelA(activeLot, u, det);
    renderPanelB(det, jev);
    renderProTools(activeLot, u, det);
    els.apiReqPre.textContent = JSON.stringify(jev.requestJson, null, 2);
    els.apiResPre.textContent = JSON.stringify(jev.responseJson, null, 2);
    renderBrief(activeLot, u, det, jev);
    if (jevUserInteracted && !applyingStore) {
      saveToProjectStore({ silent: true });
    } else {
      refreshProjectSyncBar();
    }
  }

  function applyLot(lot) {
    activeLot = { ...lot };
    activeMode = lot.defaultMode || 'tilbygg';
    els.modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === activeMode));
    const d = lot.defaults;
    els.inpBya.value = d.bya;
    els.inpFloors.value = d.floors;
    els.inpGesims.value = d.gesims;
    els.inpMone.value = d.mone;
    els.inpDist.value = d.dist;
    els.inpRoof.value = d.roof;
    els.inpHabitable.checked = d.habitable;
    els.addrStatus.textContent = `Aktivt case: ${lot.label}`;
    updateAll();
  }

  els.caseBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      jevUserInteracted = true;
      els.caseBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyLot(CASES[btn.dataset.case]);
    });
  });

  els.modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      jevUserInteracted = true;
      activeMode = btn.dataset.mode;
      els.modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === activeMode));
      updateAll();
    });
  });

  [els.inpBya, els.inpFloors, els.inpGesims, els.inpMone, els.inpDist, els.inpRoof, els.inpHabitable]
    .forEach(el => el.addEventListener('input', (e) => {
      jevUserInteracted = true;
      if (e.target === els.inpGesims && Number(els.inpMone.value) < Number(els.inpGesims.value)) {
        els.inpMone.value = els.inpGesims.value;
      } else if (e.target === els.inpMone && Number(els.inpMone.value) < Number(els.inpGesims.value)) {
        els.inpGesims.value = els.inpMone.value;
      }
      updateAll();
    }));

  document.addEventListener('click', (e) => {
    if (!els.addrSuggestions.contains(e.target) && e.target !== els.addrInput) {
      els.addrSuggestions.style.display = 'none';
    }
  });
  els.addrInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') els.addrSuggestions.style.display = 'none';
  });

  // Ekte Kartverket-adressesøk via Data (js/data.js)
  let searchTimer = null;
  els.addrInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const q = els.addrInput.value.trim();
    if (q.length < 3 || typeof Data === 'undefined') {
      els.addrSuggestions.style.display = 'none';
      return;
    }
    searchTimer = setTimeout(async () => {
      try {
        const hits = await Data.searchAddress(q);
        if (!hits.length) {
          els.addrSuggestions.style.display = 'none';
          return;
        }
        els.addrSuggestions.innerHTML = hits.map((h, i) =>
          `<button type="button" data-idx="${i}">${h.text} (${h.sted}, gnr ${h.gnr}/${h.bnr})</button>`
        ).join('');
        els.addrSuggestions.style.display = 'block';
        els.addrSuggestions.querySelectorAll('button').forEach(btn => {
          btn.addEventListener('click', () => selectRealAddress(hits[Number(btn.dataset.idx)]));
        });
      } catch {
        els.addrSuggestions.style.display = 'none';
      }
    }, 260);
  });

  async function selectRealAddress(hit) {
    els.addrSuggestions.style.display = 'none';
    els.addrInput.value = hit.text;
    els.addrStatus.textContent = `Henter matrikkel, høyder og vei fra Kartverket for ${hit.text}...`;
    els.caseBtns.forEach(b => b.classList.remove('active'));

    let lotArea = 850;
    let terrainDrop = 1.6;
    let roadDist = 12.0;
    let existingHouseBya = 0;

    try {
      const parcel = await Data.parcel(hit.lat, hit.lon);
      let parcelPts = null;
      const R = 6371000;
      const lat0 = hit.lat * Math.PI / 180;
      const toLocalXY = ([la, lo]) => [
        (lo - hit.lon) * Math.PI / 180 * R * Math.cos(lat0),
        (la - hit.lat) * Math.PI / 180 * R
      ];
      if (parcel && parcel.ring && parcel.ring.length >= 3) {
        parcelPts = parcel.ring.map(toLocalXY);
        let area = 0;
        for (let i = 0; i < parcelPts.length; i++) {
          const [x1, y1] = parcelPts[i];
          const [x2, y2] = parcelPts[(i + 1) % parcelPts.length];
          area += x1 * y2 - x2 * y1;
        }
        const calcArea = Math.round(Math.abs(area) / 2);
        if (calcArea > 120 && calcArea < 50000) lotArea = calcArea;
      }
      const hs = await Data.heights([
        [hit.lat, hit.lon],
        [hit.lat + 0.00015, hit.lon + 0.00015],
        [hit.lat - 0.00015, hit.lon - 0.00015]
      ]);
      const validHs = hs.filter(v => typeof v === 'number' && !Number.isNaN(v));
      if (validHs.length >= 2) {
        terrainDrop = round1(Math.max(...validHs) - Math.min(...validHs));
      }
      if (typeof Data.surroundings === 'function') {
        const env = await Data.surroundings(hit.lat, hit.lon, 140);
        if (env && Array.isArray(env.roads) && env.roads.length) {
          let minD = Infinity;
          for (const rd of env.roads) {
            const pts = (rd.ll || []).map(toLocalXY);
            for (let i = 1; i < pts.length; i++) {
              const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
              const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
              const t = l2 ? Math.max(0, Math.min(1, (-ax * dx - ay * dy) / l2)) : 0;
              minD = Math.min(minD, Math.hypot(ax + t * dx, ay + t * dy));
            }
          }
          if (Number.isFinite(minD)) roadDist = round1(minD);
        }
        if (env && Array.isArray(env.buildings) && parcelPts) {
          const pointInPoly = (pt, poly) => {
            let inside = false;
            for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
              const [xi, yi] = poly[i], [xj, yj] = poly[j];
              if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
            }
            return inside;
          };
          let sumB = 0;
          for (const b of env.buildings) {
            const bPts = (b.ll || []).map(toLocalXY);
            if (bPts.length < 3) continue;
            const cx = bPts.reduce((s, p) => s + p[0], 0) / bPts.length;
            const cy = bPts.reduce((s, p) => s + p[1], 0) / bPts.length;
            if (!pointInPoly([cx, cy], parcelPts)) continue;
            let ba = 0;
            for (let i = 0; i < bPts.length; i++) {
              const [x1, y1] = bPts[i], [x2, y2] = bPts[(i + 1) % bPts.length];
              ba += x1 * y2 - x2 * y1;
            }
            sumB += Math.abs(ba) / 2;
          }
          if (sumB > 10) existingHouseBya = Math.round(sumB);
        }
      }
    } catch {
      // Beholder trygge standardverdier hvis ekstern tjeneste feiler
    }

    const isTilbygg = existingHouseBya > 20 && existingHouseBya < lotArea * 0.45;
    jevUserInteracted = true;
    applyLot({
      id: 'kartverket-live',
      label: `${hit.text}, ${hit.kommune}`,
      source: 'Ekte Kartverket-oppslag + syntetisk reguleringsplan',
      gnrBnr: `${hit.gnr}/${hit.bnr}`,
      planYear: 2018,
      planNote: 'Syntetisk reguleringsplan koblet på ekte Kartverket-matrikkel.',
      lotArea,
      maxByaPct: 25,
      existingHouseBya: isTilbygg ? existingHouseBya : 0,
      parkingBya: 36,
      maxGesims: 6.5,
      maxMone: 8.5,
      maxFloors: 2,
      allowedRoofs: ['saltak', 'pulttak'],
      roadDist,
      terrainDrop,
      coastalZone: false,
      outdatedUGrad: false,
      addressMeta: {
        text: hit.text || '',
        sted: hit.sted || '',
        kommune: hit.kommune || '',
        lat: hit.lat,
        lon: hit.lon,
        gnrBnr: `${hit.gnr}/${hit.bnr}`
      },
      defaultMode: isTilbygg ? 'tilbygg' : 'nybygg',
      defaults: isTilbygg
        ? { bya: 35, floors: 1, gesims: 3.2, mone: 4.4, dist: 4.5, roof: 'saltak', habitable: true }
        : { bya: 120, floors: 2, gesims: 5.5, mone: 7.8, dist: 4.5, roof: 'saltak', habitable: true }
    });
  }

  els.copyBriefBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(els.arkitektBrief.value);
      els.copyStatus.textContent = 'Kopiert til utklippstavlen ✓';
      setTimeout(() => { els.copyStatus.textContent = ''; }, 2500);
    } catch {
      els.arkitektBrief.select();
      document.execCommand('copy');
      els.copyStatus.textContent = 'Kopiert ✓';
    }
  });

  if (els.inpModW) {
    els.inpModW.addEventListener('input', () => {
      jevUserInteracted = true;
      updateAll();
    });
  }
  if (els.copyNeighborDocBtn && els.neighborDocPreview) {
    els.copyNeighborDocBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(els.neighborDocPreview.value);
        if (els.copyNeighborStatus) {
          els.copyNeighborStatus.textContent = 'Kopiert ✓';
          setTimeout(() => { els.copyNeighborStatus.textContent = ''; }, 2500);
        }
      } catch {
        els.neighborDocPreview.select();
        document.execCommand('copy');
      }
    });
  }

  if (els.btnLoadStore) {
    els.btnLoadStore.addEventListener('click', () => {
      if (typeof ProjectStore === 'undefined') return;
      const loaded = ProjectStore.load({ hash: '' });
      if (applyProjectStoreState(loaded, { sourceLabel: 'Hentet fra ProjectStore (localStorage)' })) {
        jevUserInteracted = true;
        els.addrStatus.textContent = `Hentet fra ProjectStore: ${activeLot.label}`;
      }
    });
  }

  if (els.btnSaveStore) {
    els.btnSaveStore.addEventListener('click', () => {
      jevUserInteracted = true;
      const saved = saveToProjectStore();
      if (saved && els.addrStatus) {
        els.addrStatus.textContent = `Lagret til ProjectStore: ${activeLot.label} ✓`;
      }
    });
  }

  if (typeof ProjectStore !== 'undefined' && typeof ProjectStore.subscribe === 'function') {
    ProjectStore.subscribe((nextState, meta) => {
      refreshProjectSyncBar();
      if (meta && meta.source === 'storage' && nextState && nextState.userModified) {
        applyProjectStoreState(nextState, { sourceLabel: 'Synkronisert fra annet vindu' });
      }
    });
  }

  window.LindalJev = {
    pullFromProjectStore: () => {
      if (typeof ProjectStore === 'undefined') return false;
      return applyProjectStoreState(ProjectStore.load({ hash: '' }));
    },
    pushToProjectStore: () => saveToProjectStore()
  };

  const sharedFromHash = (typeof ProjectStore !== 'undefined' && location.hash.includes('#p='))
    ? ProjectStore.decodeShareHash(location.hash)
    : null;
  if (sharedFromHash && sharedFromHash.address) {
    jevUserInteracted = true;
    applyProjectStoreState(sharedFromHash, { sourceLabel: 'Delt prosjektlenke (ProjectStore)' });
  } else {
    applyLot(CASES.grimstad);
  }
})();
