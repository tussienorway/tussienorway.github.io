/* Oppkobling av siden */
(() => {
  const $ = id => document.getElementById(id);
  const REFS = [
    ['Barnehage i Stavanger', 'https://www.lindalmodul.no/wp-content/uploads/2026/06/Barnehage-3-768x432.jpg'],
    ['Bedehus i Sandnes', 'https://www.lindalmodul.no/wp-content/uploads/2026/06/Bedehus-768x432.jpg'],
    ['Boligområde i Grimstad', 'https://www.lindalmodul.no/wp-content/uploads/2026/06/Boligomrade-768x432.jpg'],
    ['Edens have i Grimstad', 'https://www.lindalmodul.no/wp-content/uploads/2026/06/Edens-have-1024x576.jpg'],
    ['Barnehage på Færvik, Arendal', 'https://www.lindalmodul.no/wp-content/uploads/2026/06/Barnehage-4-768x432.jpg'],
    ['Aktivitetshus på Vegårshei', 'https://www.lindalmodul.no/wp-content/uploads/2025/08/Lindalgruppen_sept_2023-65-768x557.jpg'],
    ['Enebolig', 'https://www.lindalmodul.no/wp-content/uploads/2025/09/IMG_2594-768x512.jpg'],
    ['Elvebredden, Gjesdal', 'https://www.lindalmodul.no/wp-content/uploads/2025/08/Lindalgruppen_sept_2023-66-768x555.jpg']
  ];

  function refs() {
    $('refGrid').innerHTML = REFS.map(([t, src]) => `<a class="ref" href="https://www.lindalmodul.no/arkitekter/" target="_blank" rel="noopener"><img src="${src}" alt="${t}" loading="lazy" onerror="this.remove()"><span>${t}</span></a>`).join('');
  }

  function autocomplete(input, box, onPick) {
    let timer, items = [];
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try { items = await Data.searchAddress(input.value); } catch { items = []; }
        if (!box) return;
        box.innerHTML = items.map((a, i) => `<button type="button" data-i="${i}">${a.text} <small>${a.sted} · ${a.gnr}/${a.bnr}</small></button>`).join('');
        box.querySelectorAll('button').forEach(d => d.onclick = () => {
          const a = items[+d.dataset.i];
          const typed = input.value;
          input.value = `${a.text}, ${a.sted}`;
          box.innerHTML = '';
          onPick(a, typed);
        });
      }, 250);
    });
    input.addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (!items.length) { try { items = await Data.searchAddress(input.value); } catch { items = []; } }
      const typed = input.value;
      const pickBest = items.find(x => x.exact) || items[0];
      if (pickBest) { if (box) box.innerHTML = ''; onPick(pickBest, typed); } else Planner.toast('Fant ingen adresse.');
    });
    document.addEventListener('click', e => { if (box && !box.contains(e.target) && e.target !== input) box.innerHTML = ''; });
  }

  /* Kartverket returnerer nærmeste treff når adressen ikke finnes.
     Da må siden si det, ikke presentere naboens tomt som din. */
  /* Varig varsel i tillegg til toasten: en toast forsvinner etter noen sekunder,
     og da står tallene for feil tomt igjen uten forklaring. */
  function setPlotNotice(msg) {
    const el = $('plotNotice');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = msg;
  }

  function warnMismatch(a, typed) {
    const q = String(typed || '').trim();
    if (!q || !a || a.exact !== false) { setPlotNotice(null); return; }
    const msg = `Fant ikke «${q}» — viser nærmeste treff «${a.text}» (${a.sted}). Tallene under gjelder den tomta.`;
    Planner.toast(msg, 9000);
    setPlotNotice(msg);
  }

  function pick(a, typed) {
    warnMismatch(a, typed);
    Planner.goStep(1);
    Planner.loadPlotAt(a.lat, a.lon, { text: a.text, sted: a.sted, kommune: a.kommune });
  }

  /* Mini-tomteplan i live-kortet: teiga slik Kartverket sendte den, med 4 m frisone
     (PBL § 29-4) og målestokk. Samme polygon som planleggeren bruker – ikke en illustrasjon. */
  function renderMiniPlan(p) {
    const box = $('liveMiniPlan');
    if (!box) return;
    const xy = p && p.xy;
    if (!Array.isArray(xy) || xy.length < 3 || typeof Geo === 'undefined') {
      box.hidden = true; box.innerHTML = ''; return;
    }
    const bb = Geo.bbox(xy);
    const W = 340, H = 200, pad = 24;
    const spanX = Math.max(bb.x1 - bb.x0, 1), spanY = Math.max(bb.y1 - bb.y0, 1);
    const k = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    const w = spanX * k, h = spanY * k;
    const ox = (W - w) / 2, oy = (H - h) / 2;
    const P = q => `${(ox + (q[0] - bb.x0) * k).toFixed(1)},${(H - oy - (q[1] - bb.y0) * k).toFixed(1)}`;
    const d = poly => 'M' + poly.map(P).join('L') + 'Z';
    const inner = Geo.offsetInward(xy, 4);
    const innerArea = Geo.area(inner);
    const innerOk = isFinite(innerArea) && innerArea > 0 && innerArea < (p.area || Infinity);
    const fmt = n => Number(n).toLocaleString('nb-NO', { maximumFractionDigits: 0 });

    const bar = [5, 10, 20, 25, 50, 100, 200].find(m => m * k >= 48 && m * k <= Math.max(w * 0.7, 48)) || 50;
    const barW = bar * k, barX = W - pad - barW, barY = H - 10;

    box.hidden = false;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tomtegrense fra Kartverket med 4 meters byggegrense og malestokk">
      <path d="${d(xy)}" fill="rgba(77,135,189,.13)" stroke="#4D87BD" stroke-width="2" stroke-dasharray="7 4" stroke-linejoin="round"/>
      ${innerOk ? `<path d="${d(inner)}" fill="rgba(46,125,87,.16)" stroke="#2E7D57" stroke-width="1.4" stroke-linejoin="round"/>` : ''}
      <g stroke="#47647a" stroke-width="1.2">
        <line x1="${barX}" y1="${barY}" x2="${barX + barW}" y2="${barY}"/>
        <line x1="${barX}" y1="${barY - 4}" x2="${barX}" y2="${barY + 4}"/>
        <line x1="${barX + barW}" y1="${barY - 4}" x2="${barX + barW}" y2="${barY + 4}"/>
      </g>
      <text x="${barX + barW / 2}" y="${barY - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="#47647a">${bar} m</text>
      <g transform="translate(${W - 26},18)">
        <path d="M0,-11 L4.5,7 L0,3 Z" fill="#75151E"/><path d="M0,-11 L-4.5,7 L0,3 Z" fill="#b9c6d2"/>
        <text x="0" y="20" text-anchor="middle" font-size="10" font-weight="700" fill="#75151E">N</text>
      </g>
    </svg>
    <p class="lp-cap"><span>${innerOk ? `Grønt areal = byggbar flate, ${fmt(innerArea)} m²` : 'Teiga er for smal for 4 m frisone'}</span><span>Kartverket · teig</span></p>`;
  }

  function fillLive() {
    const facts = $('liveFacts');
    const title = $('liveTitle');
    const note = $('liveNote');
    const timing = $('liveTiming');
    if (!facts || !Planner.state.plot) return;
    const S = Planner.state;
    const a = S.address || {};
    const p = S.plot;
    const T = S.terrain;
    const slope = T && isFinite(T.zmax) ? T.zmax - T.zmin : null;
    const demo = /Vennevannsveien 5/i.test(a.text || '');
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (n, d = 0) => Number(n).toLocaleString('nb-NO', { maximumFractionDigits: d, minimumFractionDigits: d });
    if (title) title.textContent = a.text || 'Tomt';
    if (note) note.textContent = demo
      ? 'Eksempel: Lindals fabrikk i Tvedestrand. Skriv din adresse over, eller test en tomt under:'
      : 'Tallene er hentet nå, fra adressen du valgte.';
    if (timing && S.loadMs != null) timing.textContent = `Hentet på ${(S.loadMs / 1000).toFixed(1).replace('.', ',')} s`;

    // Byggestatus: Foretrekk Kartverket Matrikkelen som autoritativ norsk kilde, eller OSM ved fotavtrykk
    const osmBuildings = S.env.buildings || [];
    const osmOn = osmBuildings.filter(b => b.onPlot).length;
    const osmNear = osmBuildings.length - osmOn;

    const matrikkelB = S.matrikkelBuildings || [];
    const matOn = matrikkelB.filter(b => b.onPlot).length;
    const matNear = matrikkelB.length - matOn;
    const hasSefrak = matrikkelB.some(b => b.sefrak || b.kulturminne);

    let onPlotTxt = 'Henter…';
    let nearTxt = 'Henter…';

    if (S.envLoaded && S.envOk && osmBuildings.length > 0) {
      onPlotTxt = `${osmOn} bygg (fotavtrykk)`;
      nearTxt = `${osmNear} i 150 m`;
    } else if (S.matrikkelLoaded && matrikkelB.length > 0) {
      onPlotTxt = `${matOn} ${matOn === 1 ? 'bygg' : 'bygg'} (Matrikkelen)`;
      nearTxt = `${matNear} i 150 m`;
    } else if (S.envLoaded || S.matrikkelLoaded) {
      onPlotTxt = '0 bygg registrert';
      nearTxt = '0 i 150 m';
    }

    let slopeTxt = 'Henter…';
    if (T && slope != null) {
      const desc = slope < 3 ? 'flatt terreng' : (slope < 10 ? 'slakk helning' : 'skråtomt');
      slopeTxt = `${num(slope, 1)} m (${desc})`;
    }

    // Byggbar flate: samme innover-forskyvning som planleggeren tegner byggegrensen med,
    // regnet på Kartverkets geometri. Er teiga for smal eller polygonet selvskjærende,
    // sier vi det i stedet for å pynte på tallet.
    let byggbarTxt = '–';
    let formTxt = '–';
    if (Array.isArray(p.xy) && p.xy.length >= 3 && typeof Geo !== 'undefined') {
      const bb = Geo.bbox(p.xy);
      formTxt = `${p.xy.length} knekkpunkt · ${num(bb.x1 - bb.x0)} × ${num(bb.y1 - bb.y0)} m`;
      const innerArea = Geo.area(Geo.offsetInward(p.xy, 4));
      byggbarTxt = (isFinite(innerArea) && innerArea > 0 && innerArea < p.area)
        ? `${num(innerArea)} m² (${num(innerArea / p.area * 100)} % av teiga)`
        : 'For smal til 4 m frisone';
    }

    const rows = [
      ['Gnr/bnr', p.props.matrikkelnummertekst || '–'],
      ['Kommune', a.kommune || p.props.kommunenummer || '–'],
      ['Tomteareal', num(p.area) + ' m²'],
      ['Byggbar flate, 4 m inn', byggbarTxt],
      ['Teigform', formTxt],
      ['Terreng', T && isFinite(T.zmin) ? num(T.zmin) + '–' + num(T.zmax) + ' moh.' : 'Henter…'],
      ['Høydeforskjell', slopeTxt],
      ['Nøyaktighet', p.props['nøyaktighetsklasseteig'] || 'Grønt'],
      ['Matrikkel oppdatert', (p.props.oppdateringsdato || '–').slice(0, 10) || '–'],
      ['Bygg på tomta', onPlotTxt],
      ['Nabobygg i 150 m', nearTxt],
      ['SEFRAK / Kulturminne', S.matrikkelLoaded ? (hasSefrak ? '⚠️ Registrert i nærområde' : 'Ingen registrert') : 'Sjekker…'],
      ['PBL § 29-4 byggegrense', '4,0 m frisone tegnet']
    ];
    facts.innerHTML = rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    renderMiniPlan(p);
  }

  document.addEventListener('DOMContentLoaded', () => {
    let userInteracted = false;
    let applyingExternalStore = false;
    let preserveRestoredReg = false;
    let pendingPlacement = null;

    function getCurrentCladdingKey() {
      return document.querySelector('.mat-btn.active')?.dataset?.mat || 'furu';
    }

    function setCladdingKey(key) {
      const targetKey = typeof ProjectStore !== 'undefined' ? ProjectStore.normalizeCladdingKey(key) : key;
      const btn = document.querySelector(`.mat-btn[data-mat="${targetKey}"]`);
      if (!btn) return;
      document.querySelectorAll('.mat-btn').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (typeof Viewer3D !== 'undefined' && Viewer3D.setMaterial) Viewer3D.setMaterial(targetKey);
    }

    Planner.init();
    AI.init();
    refs();
    if (typeof Viewer3D !== 'undefined' && $('module3D')) {
      Viewer3D.init('module3D');
      if ($('btnReset3D')) $('btnReset3D').onclick = () => Viewer3D.resetView();
      if ($('btnExportIFC')) $('btnExportIFC').onclick = () => Viewer3D.exportIFC();
      if ($('btnExportGLTF')) $('btnExportGLTF').onclick = () => Viewer3D.exportGLTF();
      if ($('btnExportOBJ')) $('btnExportOBJ').onclick = () => Viewer3D.exportOBJ();
      document.querySelectorAll('.mat-btn').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
        btn.onclick = () => {
          setCladdingKey(btn.dataset.mat);
          if (Planner.refresh) Planner.refresh();
          userInteracted = true;
          saveIndexProject(true);
        };
      });
    }
    autocomplete($('address'), $('suggest'), (a, typed) => {
      userInteracted = true;
      preserveRestoredReg = false;
      pendingPlacement = null;
      pick(a, typed);
    });
    $('heroSearch').addEventListener('submit', async e => {
      e.preventDefault();
      userInteracted = true;
      preserveRestoredReg = false;
      pendingPlacement = null;
      const q = $('heroAddress').value;
      document.getElementById('planlegger').scrollIntoView();
      let r = [];
      try { r = await Data.searchAddress(q); } catch { }
      // Foretrekk et treff som faktisk matcher det som ble skrevet. Kartverket
      // sorterer fuzzy-treff etter relevans, ikke etter likhet med det du skrev.
      const best = r.find(x => x.exact) || r[0];
      if (best) { $('address').value = `${best.text}, ${best.sted}`; pick(best, q); }
      else {
        const msg = `Fant ingen adresse «${q}». Kartet viser fortsatt forrige tomt — søk på nytt eller klikk i kartet.`;
        Planner.toast(msg, 9000);
        setPlotNotice(msg);
      }
    });

    function saveIndexProject(isUserAction) {
      if (applyingExternalStore || typeof ProjectStore === 'undefined') return null;
      const S = Planner.state || {};
      const addrObj = S.address ? {
        text: S.address.text || '',
        sted: S.address.sted || '',
        kommune: S.address.kommune || '',
        lat: S.address.lat,
        lon: S.address.lon,
        gnrBnr: S.plot?.props?.matrikkelnummertekst || ''
      } : undefined;
      return ProjectStore.save({
        ...(addrObj ? { address: addrObj } : {}),
        plotAreaSqm: Number($('regPlotArea')?.value || S.plot?.area || 820),
        scenario: regScenario,
        profileId: $('regProfile')?.value || 'smahus',
        existingByaSqm: Number($('regExistingBya')?.value || 115),
        maxByaPct: Number($('regMaxByaPct')?.value || 25),
        parkingSpaces: Number($('regParking')?.value ?? 2),
        maxGesims: Number($('regMaxGesims')?.value || 6.5),
        maxMone: Number($('regMaxMone')?.value || 8.5),
        habitable: $('regHabitable') ? $('regHabitable').checked : true,
        building: {
          modCount: Number($('modCount')?.value || 3),
          modLen: Number($('modLen')?.value || 10.2),
          modWidth: Number($('modWidth')?.value || 3.9),
          floors: Number($('floors')?.value || 2),
          roof: $('roof')?.value || 'saltak',
          level: $('level')?.value || 'modul',
          cladding: getCurrentCladdingKey()
        },
        cladding: getCurrentCladdingKey(),
        placement: S.house ? { ...S.house } : undefined
      }, { sourcePage: 'index', userModified: Boolean(isUserAction), silent: true });
    }

    const onPlotProgress = (ev) => {
      if (pendingPlacement && ev && ev.type === 'plot-basic-loaded' && typeof Planner.setHousePlacement === 'function') {
        const pl = pendingPlacement;
        pendingPlacement = null;
        Planner.setHousePlacement(pl);
      }
      const c = Planner.context();
      if (c && c.adresse && $('cfWhere')) $('cfWhere').value = `${c.adresse} (gnr/bnr ${c.gnrbnr || '–'})`;
      fillLive();
      if (preserveRestoredReg) renderRegulationCard();
      else syncRegFromPlot();
      if (Planner.state?.address) {
        saveIndexProject(userInteracted);
      }
    };
    document.addEventListener('plot-basic-loaded', onPlotProgress);
    document.addEventListener('plot-terrain-loaded', onPlotProgress);
    document.addEventListener('plot-matrikkel-loaded', onPlotProgress);
    document.addEventListener('plot-loaded', onPlotProgress);
    document.addEventListener('user-plot-selected', () => {
      userInteracted = true;
      preserveRestoredReg = false;
      pendingPlacement = null;
    });
    document.addEventListener('house-placement-changed', () => {
      userInteracted = true;
      saveIndexProject(true);
    });

    ['modCount', 'modLen', 'modWidth', 'floors', 'roof', 'level', 'setback', 'maxBya', 'rotSlider'].forEach(id => {
      $(id)?.addEventListener('change', () => {
        userInteracted = true;
        saveIndexProject(true);
      });
    });
    document.querySelectorAll('.preset').forEach(btn => {
      btn.addEventListener('click', () => {
        userInteracted = true;
        saveIndexProject(true);
      });
    });
    $('btnOptimize')?.addEventListener('click', () => {
      userInteracted = true;
    });

    document.querySelectorAll('.live-preset-btn').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
      btn.addEventListener('click', async () => {
        userInteracted = true;
        preserveRestoredReg = false;
        pendingPlacement = null;
        document.querySelectorAll('.live-preset-btn').forEach(b => {
          b.classList.remove('active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        if (btn.dataset.lat && btn.dataset.lon) {
          Planner.loadPlotAt(+btn.dataset.lat, +btn.dataset.lon, {
            text: btn.dataset.text || '',
            sted: btn.dataset.sted || '',
            kommune: btn.dataset.kommune || ''
          });
        } else if (btn.dataset.q) {
          try {
            const r = await Data.searchAddress(btn.dataset.q);
            if (r[0]) {
              if ($('address')) $('address').value = `${r[0].text}, ${r[0].sted}`;
              Planner.loadPlotAt(r[0].lat, r[0].lon, { text: r[0].text, sted: r[0].sted, kommune: r[0].kommune });
            } else {
              Planner.toast('Fant ikke eksempeladresse hos Kartverket.');
            }
          } catch (err) {
            Planner.toast('Kunne ikke slå opp eksempeladresse.');
          }
        }
      });
    });

    // Regulerings- og utnyttelseskalkulator (Tilbygg på eksisterende hus vs. Ubebygd tomt)
    let regScenario = 'tilbygg';
    let lastRegEval = null;
    const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function renderRegulationCard() {
      const card = $('regResultCard');
      if (!card || typeof Regulation === 'undefined') return;
      const existWrap = $('regExistingWrap');
      if (existWrap) existWrap.style.opacity = regScenario === 'tilbygg' ? '1' : '0.45';
      if ($('regExistingBya')) $('regExistingBya').disabled = regScenario !== 'tilbygg';

      const S = Planner.state || {};
      const T = S.terrain;
      const slope = T && isFinite(T.zmax) ? Math.max(0, T.zmax - T.zmin) : 1.0;
      const res = Regulation.evaluateFeasibility({
        scenario: regScenario,
        profileId: $('regProfile')?.value || 'smahus',
        address: S.address?.text || '',
        plotAreaSqm: Number($('regPlotArea')?.value || 820),
        existingByaSqm: regScenario === 'tilbygg' ? Number($('regExistingBya')?.value || 0) : 0,
        maxByaPct: Number($('regMaxByaPct')?.value || 25),
        parkingSpaces: Number($('regParking')?.value ?? 2),
        maxGesims: Number($('regMaxGesims')?.value || 6.5),
        maxMone: Number($('regMaxMone')?.value || 8.5),
        terrainDropM: slope,
        habitable: $('regHabitable') ? $('regHabitable').checked : true
      });
      lastRegEval = res;

      if (!res.valid) {
        card.innerHTML = `<div class="check bad"><span class="ic">✕</span><div><b>Sjekk tallene</b><br>${escHtml(res.error)}</div></div>`;
        return;
      }

      const addrHeading = S.address?.text
        ? `${escHtml(S.address.text)}${S.plot?.props?.matrikkelnummertekst ? ' · Gnr/bnr ' + escHtml(S.plot.props.matrikkelnummertekst) : ''}`
        : 'Eksempelberegning (søk opp din adresse over for egne Kartverket-tall)';

      card.innerHTML = `
        <span class="pill" style="background:#4D87BD">${escHtml(res.scenarioLabel)}</span>
        <h3 style="margin:8px 0 4px">${addrHeading}</h3>
        <p class="hint" style="margin:0 0 8px">${escHtml(res.profileLabel)} — veiledende sjekk mot reguleringsrammer og PBL § 29-4.</p>
        <div class="reg-kpis">
          <div class="reg-kpi">
            <strong>${res.remainingByaSqm} m²</strong>
            <span>${res.scenario === 'tilbygg' ? 'Rest-BYA til tilbygg' : 'Tilgjengelig BYA'} (av ${res.maxAllowedByaSqm} m²)</span>
          </div>
          <div class="reg-kpi">
            <strong>~${res.estimatedMaxNewBraSqm} m²</strong>
            <span>Mulig ny bruksflate (BRA)</span>
          </div>
          <div class="reg-kpi">
            <strong>${res.maxGesims.toFixed(1)} / ${res.maxMone.toFixed(1)} m</strong>
            <span>Maks gesims- / mønehøyde</span>
          </div>
          <div class="reg-kpi">
            <strong>≥ ${res.pblStandardSetbackM.toFixed(1)} m</strong>
            <span>Avstand nabogrense (PBL § 29-4)</span>
          </div>
        </div>
        <div class="reg-fit-banner">
          <b>🏠 Anbefalt Lindal-løsning:</b> ${escHtml(res.lindalFit)}<br>
          <span style="font-size:.82rem;color:#2c593d"><b>Søknadsform:</b> ${escHtml(res.permitSummary)}</span>
        </div>
        ${typeof Regulation.evaluateNs3940 === 'function' ? (() => {
          const cfg = res.suggestedConfig;
          const sugFootprint = cfg ? (cfg.modCount * cfg.modWidth * cfg.modLen) : res.remainingByaSqm;
          const ns = Regulation.evaluateNs3940({
            footprintSqm: sugFootprint,
            floors: cfg?.floors || 2
          });
          return `<div class="kv" style="margin:8px 0;padding:8px 10px;background:#f8f7f3;border-radius:8px;font-size:.82rem">
            <span><b>NS 3940:2023</b></span>
            <b>BRA-i ${ns.braI} m² · BRA-e ${ns.braE} m² · TBA ${ns.tba} m² (BRA ${ns.sumBra} m²)</b>
          </div>`;
        })() : ''}
        <div>
          ${res.requirements.map(r => `
            <div class="check ${r.status === 'ok' ? 'ok' : 'warn'}">
              <span class="ic">${r.status === 'ok' ? '✓' : '!'}</span>
              <div><b>${escHtml(r.title)}</b><br>${escHtml(r.detail)}</div>
            </div>
          `).join('')}
        </div>`;
    }

    function syncRegFromPlot() {
      if (!Planner.state?.plot || typeof Regulation === 'undefined') return;
      const p = Planner.state.plot;
      const onPlotBlds = (Planner.state.env?.buildings || []).filter(b => b.onPlot);
      const existingArea = Math.round(onPlotBlds.reduce((s, b) => s + (b.area || 0), 0));
      const clampedArea = Math.min(100000, Math.max(50, Math.round(p.area)));
      if ($('regPlotArea')) $('regPlotArea').value = String(clampedArea);

      // Hvis tomta faktisk har moderat boligbebyggelse (< 60 % av tomta), velg tilbygg, ellers ubebygd/nybygg på store industri-/råtomter
      if (existingArea > 20 && existingArea < clampedArea * 0.45) {
        regScenario = 'tilbygg';
        if ($('regExistingBya')) $('regExistingBya').value = String(existingArea);
      } else if (existingArea === 0) {
        regScenario = 'nybygg';
        if ($('regExistingBya')) $('regExistingBya').value = '0';
      }
      document.querySelectorAll('#regScenarioTabs .reg-tab').forEach(b => {
        const active = b.dataset.scen === regScenario;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderRegulationCard();
    }

    if ($('regScenarioTabs')) {
      document.querySelectorAll('#regScenarioTabs .reg-tab').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
        btn.addEventListener('click', () => {
          regScenario = btn.dataset.scen;
          document.querySelectorAll('#regScenarioTabs .reg-tab').forEach(b => {
            const active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', String(active));
          });
          if (regScenario === 'tilbygg' && Number($('regExistingBya')?.value || 0) === 0) {
            $('regExistingBya').value = '115';
          }
          renderRegulationCard();
          userInteracted = true;
          saveIndexProject(true);
        });
      });
      $('regProfile')?.addEventListener('change', (e) => {
        const prof = Regulation.PROFILES[e.target.value];
        if (prof) {
          if ($('regMaxByaPct')) $('regMaxByaPct').value = String(prof.maxByaPct);
          if ($('regMaxGesims')) $('regMaxGesims').value = String(prof.maxGesims);
          if ($('regMaxMone')) $('regMaxMone').value = String(prof.maxMone);
          if ($('regParking')) $('regParking').value = String(prof.parkingSpaces);
        }
        renderRegulationCard();
        userInteracted = true;
        saveIndexProject(true);
      });
      ['regPlotArea', 'regExistingBya', 'regMaxByaPct', 'regParking', 'regMaxGesims', 'regMaxMone', 'regHabitable'].forEach(id => {
        $(id)?.addEventListener('input', renderRegulationCard);
        $(id)?.addEventListener('change', () => {
          renderRegulationCard();
          userInteracted = true;
          saveIndexProject(true);
        });
      });
      $('btnApplyRegToPlanner')?.addEventListener('click', () => {
        if (lastRegEval && lastRegEval.valid && lastRegEval.suggestedConfig) {
          const cfg = lastRegEval.suggestedConfig;
          if ($('modCount')) $('modCount').value = String(cfg.modCount);
          if ($('modLen')) $('modLen').value = String(cfg.modLen);
          if ($('modWidth')) $('modWidth').value = String(cfg.modWidth);
          if ($('floors')) $('floors').value = String(cfg.floors);
          if ($('maxBya')) $('maxBya').value = String(lastRegEval.maxByaPct);
          userInteracted = true;
          $('modCount')?.dispatchEvent(new Event('change'));
          Planner.goStep(2);
          document.getElementById('planlegger')?.scrollIntoView({ behavior: 'smooth' });
          Planner.toast('Overførte anbefalt modulstørrelse til 3D-planleggeren ✔');
        }
      });
      renderRegulationCard();
    }
    const openProsjektpakke = () => {
      const dlg = $('prosjektpakkeDialog');
      if (!dlg || typeof dlg.showModal !== 'function') {
        document.getElementById('kontakt')?.scrollIntoView();
        return;
      }
      userInteracted = true;
      const c = Planner.context();
      const brief = (typeof AI !== 'undefined' && AI.describe) ? AI.describe() : '';
      const snap = saveIndexProject(true);
      const shareUrl = (typeof ProjectStore !== 'undefined' && snap)
        ? ProjectStore.encodeShareUrl(snap, location.href.split('#')[0])
        : location.href;
      if ($('pkgShareUrl')) $('pkgShareUrl').value = shareUrl;
      if ($('pkgBriefText')) $('pkgBriefText').value = brief + (c ? `\n\n--- Tekniske nøkkeltall ---\nGnr/bnr: ${c.gnrbnr || '–'}\nTomteareal: ${c.tomteareal_m2} m²\nBYA totalt: ${c.bya_prosent_inkl_parkering}%` : '');
      if ($('pkgSummary')) {
        $('pkgSummary').innerHTML = c
          ? `<b>${escHtml(c.adresse || 'Valgt tomt')}</b> · Gnr/bnr ${escHtml(c.gnrbnr || '–')} · ${c.tomteareal_m2} m²<br>` +
            `<span>${escHtml(c.hus.type)}: ${c.hus.fotavtrykk}, ${c.hus.etasjer} etg (${c.hus.BRA_m2} m² BRA)</span>`
          : '<b>Ingen tomt lastet ennå</b> — velg en tomt for å fylle inn matrikkel og modulmål.';
      }
      if ($('pkgMailtoLink')) {
        const subj = 'Prosjektpakke – ' + (c?.adresse || 'Lindal Modul');
        const body = `${brief}\n\nDelbar tomtelenke:\n${shareUrl}`;
        $('pkgMailtoLink').href = `mailto:post@lindalgruppen.no?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
      }
      if ($('pkgCopyStatus')) $('pkgCopyStatus').textContent = '';
      if (!dlg.open) dlg.showModal();
    };

    $('btnNavPackage')?.addEventListener('click', openProsjektpakke);
    $('btnMobilePackage')?.addEventListener('click', () => {
      document.getElementById('mobileNavMenu')?.hidePopover?.();
      openProsjektpakke();
    });
    $('btnOpenPackage')?.addEventListener('click', openProsjektpakke);
    $('btnOpenPackageContact')?.addEventListener('click', openProsjektpakke);
    $('pkgCopyShareBtn')?.addEventListener('click', () => {
      const val = $('pkgShareUrl')?.value || '';
      navigator.clipboard?.writeText(val).catch(() => {});
      if ($('pkgCopyStatus')) $('pkgCopyStatus').textContent = 'Delbar tomtelenke kopiert ✓';
    });
    $('pkgCopyBriefBtn')?.addEventListener('click', () => {
      const val = $('pkgBriefText')?.value || '';
      navigator.clipboard?.writeText(val).catch(() => {});
      if ($('pkgCopyStatus')) $('pkgCopyStatus').textContent = 'Arkitekt-brief kopiert ✓';
    });
    $('pkgPrintBtn')?.addEventListener('click', () => {
      $('prosjektpakkeDialog')?.close();
      $('btnReport')?.click();
    });
    $('pkgDxfBtn')?.addEventListener('click', () => Planner.exportDXF && Planner.exportDXF());
    $('pkgGeoBtn')?.addEventListener('click', () => Planner.exportGeoJSON && Planner.exportGeoJSON());
    $('pkgIfcBtn')?.addEventListener('click', () => $('btnExportIFC')?.click());
    $('pkgGltfBtn')?.addEventListener('click', () => $('btnExportGLTF')?.click());

    $('btnToContact').onclick = () => {
      $('cfDesc').value = AI.describe();
      const c = Planner.context(); if (c && c.adresse) $('cfWhere').value = `${c.adresse} (gnr/bnr ${c.gnrbnr || '–'})`;
      document.getElementById('kontakt').scrollIntoView();
    };
    $('btnAutoDesc').onclick = () => { $('cfDesc').value = AI.describe(); };
    $('contactForm').addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const body = `Navn: ${f.get('navn')}\nFirma: ${f.get('firma') || '-'}\nE-post: ${f.get('epost')}\nTelefon: ${f.get('tlf') || '-'}\nType: ${f.get('type')}\nHvor: ${f.get('hvor')}\n\n${f.get('beskrivelse')}\n\n--- Henvendelse via Lindal Modul AI ---\n\n--- Tomteanalyse (JSON) ---\n${JSON.stringify(Planner.context(), null, 1)}`;
      location.href = `mailto:post@lindalgruppen.no?subject=${encodeURIComponent('Arkitekthjelp – ' + (f.get('hvor') || f.get('type')))}&body=${encodeURIComponent(body)}`;
    });

    function applyStoreToIndex(shared, opts = {}) {
      if (!shared || !shared.building) return;
      applyingExternalStore = true;
      try {
        if ($('modCount')) $('modCount').value = String(shared.building.modCount);
        if ($('modLen')) $('modLen').value = String(shared.building.modLen);
        if ($('modWidth')) $('modWidth').value = String(shared.building.modWidth);
        if ($('floors')) $('floors').value = String(shared.building.floors);
        if ($('roof')) $('roof').value = shared.building.roof;
        if ($('level')) $('level').value = shared.building.level;
        setCladdingKey(shared.building.cladding);
        if ($('regPlotArea')) $('regPlotArea').value = String(shared.plotAreaSqm);
        if ($('regExistingBya')) $('regExistingBya').value = String(shared.existingByaSqm ?? 115);
        if ($('regMaxByaPct')) $('regMaxByaPct').value = String(shared.maxByaPct);
        if ($('regParking')) $('regParking').value = String(shared.parkingSpaces ?? 2);
        if ($('regMaxGesims')) $('regMaxGesims').value = String(shared.maxGesims ?? 6.5);
        if ($('regMaxMone')) $('regMaxMone').value = String(shared.maxMone ?? 8.5);
        if ($('regHabitable')) $('regHabitable').checked = shared.habitable !== false;
        if ($('regProfile')) $('regProfile').value = shared.profileId;
        if ($('maxBya')) $('maxBya').value = String(shared.maxByaPct);
        regScenario = shared.scenario || 'tilbygg';
        document.querySelectorAll('#regScenarioTabs .reg-tab').forEach(b => {
          const active = b.dataset.scen === regScenario;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderRegulationCard();
        if (Planner.refresh) Planner.refresh();
        if (opts.loadPlot && shared.address && Number.isFinite(shared.address.lat) && Number.isFinite(shared.address.lon)) {
          preserveRestoredReg = true;
          if (shared.placement && (shared.placement.cx !== 0 || shared.placement.cy !== 0 || shared.placement.facing !== 180)) {
            pendingPlacement = { ...shared.placement };
          }
          pick(shared.address);
        } else if (!opts.loadPlot && shared.placement && typeof Planner.setHousePlacement === 'function') {
          if (shared.placement.cx !== 0 || shared.placement.cy !== 0 || shared.placement.facing !== 180) {
            Planner.setHousePlacement(shared.placement);
          }
        }
      } finally {
        applyingExternalStore = false;
      }
    }

    if (typeof ProjectStore !== 'undefined' && typeof ProjectStore.subscribe === 'function') {
      ProjectStore.subscribe((nextState, meta) => {
        if (meta && meta.source === 'storage' && nextState && nextState.userModified) {
          const curAddr = Planner.state?.address;
          const nxtAddr = nextState.address;
          const addrChanged = Boolean(
            nxtAddr && Number.isFinite(nxtAddr.lat) && Number.isFinite(nxtAddr.lon) &&
            (!curAddr || Math.abs((curAddr.lat || 0) - nxtAddr.lat) > 0.0001 || Math.abs((curAddr.lon || 0) - nxtAddr.lon) > 0.0001)
          );
          applyStoreToIndex(nextState, { loadPlot: addrChanged });
          Planner.toast('Prosjekttilstand synkronisert fra annet vindu ✔', 2500);
        }
      });
    }

    // Forhåndslast delt lenke (#p=...), lagret ProjectStore eller Lindal Modul sitt eget fabrikkområde
    setTimeout(() => {
      const shared = (typeof ProjectStore !== 'undefined' && location.hash.includes('#p='))
        ? ProjectStore.decodeShareHash(location.hash)
        : null;
      if (shared && shared.building) {
        userInteracted = true;
        applyStoreToIndex(shared, { loadPlot: true });
      } else {
        const saved = (typeof ProjectStore !== 'undefined' && typeof ProjectStore.hasSaved === 'function')
          ? ProjectStore.hasSaved()
          : null;
        if (saved && saved.userModified && saved.data) {
          userInteracted = true;
          applyStoreToIndex(saved.data, { loadPlot: true });
        } else if (!Planner.state.plot) {
          pick({ text: 'Vennevannsveien 5', sted: '4900 Tvedestrand', kommune: 'Tvedestrand', lat: 58.6128, lon: 8.901 });
        }
      }
      if (location.hash === '#prosjektpakke') {
        if (Planner.state.plot) openProsjektpakke();
        else document.addEventListener('plot-basic-loaded', openProsjektpakke, { once: true });
      }
    }, 400);
  });
})();
