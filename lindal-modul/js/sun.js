/* Solposisjon (SunCalc-algoritmen) + skygge-geometri
   + visuell tilleggsmodul (myk skygge, gyllen solbue, dagslys-syklus, jevn tidslinje).
   Det offentlige API-et mot planner.js er uendret:
   Sun.position, Sun.osloDate, Sun.shadow, Sun.shaded, Sun.sunHours, Sun.dayLength, Sun.fmt */
const Sun = (() => {
  const rad = Math.PI / 180, dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, e = rad * 23.4397;
  const toDays = d => d.valueOf() / dayMs - 0.5 + J1970 - J2000;
  const dec = l => Math.asin(Math.sin(e) * Math.sin(l));
  const ra = l => Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l));

  /* returns { bearing: compass deg (0=N, 90=Ø), altitude: deg } */
  function position(date, lat, lon) {
    const lw = rad * -lon, phi = rad * lat, d = toDays(date);
    const M = rad * (357.5291 + 0.98560028 * d);
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const L = M + C + rad * 102.9372 + Math.PI;
    const δ = dec(L), α = ra(L);
    const H = rad * (280.16 + 360.9856235 * d) - lw - α;
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(δ) * Math.cos(phi));
    const alt = Math.asin(Math.sin(phi) * Math.sin(δ) + Math.cos(phi) * Math.cos(δ) * Math.cos(H));
    return { bearing: (az / rad + 180 + 360) % 360, altitude: alt / rad };
  }

  /* norsk tid (CET/CEST) -> Date */
  function lastSunday(y, m) { const d = new Date(Date.UTC(y, m + 1, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d; }
  function osloDate(y, m, day, hour) {
    const utcGuess = Date.UTC(y, m, day, 0, 0) + hour * 36e5;
    const dstStart = lastSunday(y, 2).getTime() + 1 * 36e5;   // 01:00 UTC
    const dstEnd = lastSunday(y, 9).getTime() + 1 * 36e5;
    const off = (utcGuess - 1 * 36e5 >= dstStart && utcGuess - 2 * 36e5 < dstEnd) ? 2 : 1;
    return new Date(utcGuess - off * 36e5);
  }

  /* skyggepolygon for et volum med fotavtrykk poly (lokale meter) og høyde h */
  function shadow(poly, h, sun) {
    if (sun.altitude <= 0.5) return null;
    const L = Math.min(h / Math.tan(sun.altitude * rad), 400);
    const v = Geo.bearingVec(sun.bearing + 180);
    const moved = poly.map(([x, y]) => [x + v[0] * L, y + v[1] * L]);
    return Geo.hull(poly.concat(moved));
  }

  /* er punkt p skyggelagt av noen hindringer [{poly,h}] ved gitt solposisjon */
  function shaded(p, sun, obstacles) {
    if (sun.altitude <= 0) return true;
    const dir = Geo.bearingVec(sun.bearing);
    const tanA = Math.tan(sun.altitude * rad);
    for (const o of obstacles) {
      if (Geo.inside(p, o.poly)) continue;
      const d = Geo.rayHit(p, dir, o.poly);
      if (d !== Infinity && o.h > d * tanA) return true;
    }
    return false;
  }

  /* soltimer på et punkt foran en fasade med gitt normal (bearing), dag = {y,m,d} */
  function sunHours(p, facing, day, lat, lon, obstacles, step = 0.5, needFacade = true) {
    let hrs = 0, firstSun = null, lastSun = null;
    for (let h = 4; h <= 23; h += step) {
      const s = position(osloDate(day.y, day.m, day.d, h), lat, lon);
      if (s.altitude <= 2) continue;
      if (needFacade && Geo.angDiff(s.bearing, facing) > 95) continue;
      if (shaded(p, s, obstacles)) continue;
      hrs += step;
      if (firstSun === null) firstSun = h;
      lastSun = h;
    }
    return { hours: hrs, first: firstSun, last: lastSun };
  }

  function dayLength(day, lat, lon) {
    let hrs = 0, rise = null, set = null;
    for (let h = 0; h <= 24; h += 0.25) {
      const s = position(osloDate(day.y, day.m, day.d, h), lat, lon);
      if (s.altitude > -0.83) { hrs += 0.25; if (rise === null) rise = h; set = h; }
    }
    return { hours: hrs, rise, set };
  }

  const fmt = h => h == null ? '–' : `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  return { position, osloDate, shadow, shaded, sunHours, dayLength, fmt };
})();

/* ============================================================
   VISUELL TILLEGGSMODUL – eies av sun.js, krever INGEN endringer i planner.js
   1. Mykere skygger: CSS-uskarphet (blur) på Leaflet sitt skyggepanelet,
      så de harde svarte polygonene får naturlig, diffus kant.
   2. Gyllen solbue for valgt dag: gradient-bue (oransje ved horisont ->
      gyllen høyt på himmelen) med glødende solposisjonsmarkør + opp/nedgangstid.
   3. Dagslys-syklus: varm morgen-/kveld-tone og kjølig nattfarge over kartet,
      styrt av solhøyden for valgt klokkeslett.
   4. Jevn animert tidslinje: «Spill av dagen» kjører med requestAnimationFrame
      og glidende 0,05t-steg (istedenfor 0,25t hopp) – skyggen glir mykt over tomta.
   Modulen starter seg selv og fanger kartet via L.Map-addInitHook.
   ============================================================ */
const SunViz = (() => {
  const $ = id => document.getElementById(id);
  let map = null, arcLayer = null, sunMarker = null, tintEl = null;
  let playing = false, rafId = 0, lastFrame = 0, lastEmit = 0, lastKey = '';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* Farge på solbue-segment etter solhøyde: varm oransje ved horisont, gyllen høyt */
  function arcColor(alt) {
    const t = clamp(alt / 45, 0, 1);
    const r = 255;
    const g = Math.round(lerp(140, 205, t));
    const b = Math.round(lerp(45, 80, t));
    return `rgb(${r},${g},${b})`;
  }

  /* Planner-snakket: Planner.state er samme objekt som planner.js sin S */
  function state() {
    return (typeof Planner !== 'undefined' && Planner.state && Planner.state.plot) ? Planner.state : null;
  }

  function injectStyle() {
    if (document.getElementById('sunviz-style')) return;
    const css = document.createElement('style');
    css.id = 'sunviz-style';
    css.textContent = `
/* Mykere skygger: diffus kant på alle skyggepolygoner i kartet */
.leaflet-shadows-pane{filter:blur(3px)}
/* Gyllen solposisjonsmarkør på solbuen (puls, glød) */
.sun-arc-marker{display:grid;place-items:center;background:none;border:none}
.sun-arc-dot{width:12px;height:12px;border-radius:50%;
  background:radial-gradient(circle at 35% 32%, #fff8dc, #ffd54a 55%, #ffb300);
  box-shadow:0 0 10px 3px rgba(255,180,40,.8), 0 0 24px 9px rgba(255,170,30,.35);
  animation:sun-pulse 2.6s ease-in-out infinite}
@keyframes sun-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.22)}}
/* Dagslys-syklus: tone over kartet (morgen -> kveld -> natt) */
.lindal-daytint{position:absolute;inset:0;z-index:385;pointer-events:none;border-radius:inherit;
  transition:background .5s ease}
/* Eksisterende sol-emoji får samme pulserende glød */
.sun-icon{animation:sun-pulse 2.6s ease-in-out infinite}
/* Tidslinje: gylt aksent på glidebryteren */
#timeSlider{accent-color:#f2b705}`;
    document.head.appendChild(css);
  }

  function onMapReady() {
    if (!map || arcLayer) return;
    arcLayer = L.layerGroup().addTo(map);
    tintEl = document.createElement('div');
    tintEl.className = 'lindal-daytint';
    map.getContainer().appendChild(tintEl);
    sync();
  }

  function hideSunMarker() {
    if (sunMarker) { sunMarker.remove(); sunMarker = null; }
  }

  /* Gyllen solbue for dagens solbane, tegnet rundt huset + posisjonsmarkør */
  function drawArc() {
    if (!map || !arcLayer) return;
    arcLayer.clearLayers();
    sunMarker = null;
    const S = state();
    if (!S || !S.day || !Geo.origin) return;
    const o = Geo.origin, day = S.day;
    const dl = Sun.dayLength(day, o.lat, o.lon);
    if (dl.rise == null || dl.set == null) return;
    const H = S.house, R = 36; // bueradius i meter rundt huset
    const lo = Math.max(dl.rise, 4), hi = Math.min(dl.set, 23);
    if (hi <= lo) return;

    const at = h => {
      const s = Sun.position(Sun.osloDate(day.y, day.m, day.d, h), o.lat, o.lon);
      const v = Geo.bearingVec(s.bearing);
      return [Geo.toLL(H.cx + v[0] * R, H.cy + v[1] * R), s];
    };

    /* Bue som gradient: ett polyline-segment per steg, farge/opacity etter solhøyde */
    const n = 40;
    let firstLL = null, lastLL = null;
    for (let i = 0; i < n; i++) {
      const h0 = lo + (hi - lo) * i / n, h1 = lo + (hi - lo) * (i + 1) / n;
      const [ll0, s0] = at(h0), [ll1, s1] = at(h1);
      const mid = (s0.altitude + s1.altitude) / 2;
      if (!firstLL) firstLL = ll0;
      lastLL = ll1;
      if (s0.altitude <= 0 && s1.altitude <= 0) continue;
      L.polyline([ll0, ll1], {
        color: arcColor(mid), weight: 2.5,
        opacity: 0.30 + 0.55 * clamp(mid / 40, 0, 1),
        interactive: false
      }).addTo(arcLayer);
    }
    /* Endepunkter med soloppgang/nedgang-tid */
    if (firstLL) {
      L.circleMarker(firstLL, { radius: 2.5, color: '#ff9d45', weight: 1.5, fillColor: '#ffd0a0', fillOpacity: .9, interactive: false })
        .addTo(arcLayer).bindTooltip(`Soloppgang ${Sun.fmt(dl.rise)}`, { direction: 'top' });
      L.circleMarker(lastLL, { radius: 2.5, color: '#ff9d45', weight: 1.5, fillColor: '#ffd0a0', fillOpacity: .9, interactive: false })
        .addTo(arcLayer).bindTooltip(`Solnedgang ${Sun.fmt(dl.set)}`, { direction: 'top' });
    }

    /* Glødende solposisjonsmarkør på buen for valgt klokkeslett */
    const h = S.hour == null ? 15 : S.hour;
    if (h >= lo && h <= hi) {
      const [ll, s] = at(h);
      if (s.altitude > 0) {
        sunMarker = L.marker(ll, {
          icon: L.divIcon({ className: 'sun-arc-marker', html: '<div class="sun-arc-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
          interactive: false, zIndexOffset: 1100
        }).addTo(arcLayer);
      }
    }
  }

  /* Dagslys-syklus: varm/kjølig tone over kartet etter solhøyden akkurat nå */
  function updateTint() {
    if (!tintEl) return;
    const S = state();
    let alt = null, h = null;
    const o = Geo.origin;
    if (S && S.day && o) {
      h = S.hour == null ? 15 : S.hour;
      alt = Sun.position(Sun.osloDate(S.day.y, S.day.m, S.day.d, h), o.lat, o.lon).altitude;
    } else if (o) {
      alt = Sun.position(new Date(), o.lat, o.lon).altitude;
    }
    let bg = 'none';
    if (alt != null) {
      if (alt <= -4) {
        /* natt: kjølig dypblå */
        bg = 'linear-gradient(180deg, rgba(10,18,48,0.46), rgba(16,26,58,0.58))';
      } else if (alt < 16) {
        /* gyllen time: varm tone nær horisont, kaldere og svakere jo høyere solen står */
        const t = clamp(alt / 16, 0, 1);
        const warm = 0.20 * (1 - t);
        const cool = 0.30 * (1 - t) * (1 - t);
        const morning = h == null || h < 11;
        const r = 255;
        const g = Math.round(morning ? lerp(165, 195, t) : lerp(145, 175, t));
        const b = Math.round(morning ? lerp(140, 165, t) : lerp(85, 105, t));
        bg = `linear-gradient(180deg, rgba(${r},${g},${b},${(warm + cool * 0.5).toFixed(3)}), rgba(28,48,96,${cool.toFixed(3)}))`;
      }
    }
    tintEl.style.background = bg;
  }

  /* Sammensatt oppdatering; hopper over når ingenting har endret seg */
  function sync() {
    const S = state();
    const key = S ? `${(S.hour ?? 15).toFixed(3)}|${S.day.y}-${S.day.m}-${S.day.d}|${S.house.cx.toFixed(1)}|${S.house.cy.toFixed(1)}|${S.house.facing}` : 'empty';
    if (key === lastKey) return;
    lastKey = key;
    drawArc();
    updateTint();
  }

  /* Jevn animasjon av dagen: glidende steg med requestAnimationFrame.
     planner.js sin kostbare evaluering trigges maks 20 ganger/s, mens
     S.hour glir kontinuerlig – skyggen beveger seg mykt, ikke i 0,25t-hopp. */
  function tick(t) {
    if (!playing) return;
    const dt = Math.min(0.12, (t - lastFrame) / 1000);
    lastFrame = t;
    const S = state();
    if (!S) { playing = false; return; }
    let h = (S.hour == null ? 15 : S.hour) + dt * 2.4;   /* ca. 2,4 timer per sekund */
    if (h > 23) h = 4;
    S.hour = h;
    if (t - lastEmit >= 50) {
      lastEmit = t;
      const sl = $('timeSlider');
      if (sl) sl.value = h;
      const rs = $('rotSlider');
      if (rs && S.house && Math.round(+rs.value) === Math.round(S.house.facing)) {
        /* ufarlig re-render-trigger: facing er uendret, planner tegner på nytt */
        rs.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (sl) {
        sl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      sync();
    }
    rafId = requestAnimationFrame(tick);
  }

  function togglePlay() {
    const btn = $('btnPlay');
    if (!btn) return;
    playing = !playing;
    btn.textContent = playing ? '⏸ Stopp' : '▶ Spill av dagen';
    if (playing) {
      lastFrame = performance.now();
      lastEmit = 0;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafId);
    }
  }

  function setup() {
    injectStyle();
    const sl = $('timeSlider');
    if (sl) sl.addEventListener('input', sync);
    const di = $('dateInput');
    if (di) di.addEventListener('change', sync);
    document.querySelectorAll('.date-presets .chip').forEach(ch => ch.addEventListener('click', () => setTimeout(sync, 0)));
    const bp = $('btnPlay');
    if (bp) bp.onclick = togglePlay;   /* erstatter grovkornet 0,25t-avspilling */
    document.addEventListener('plot-loaded', () => setTimeout(sync, 100));
    setInterval(sync, 500);
    sync();
  }

  /* Start: fang kart-instansen Leaflet lager (planner.js initieres senere) */
  (function boot() {
    if (window.L && L.Map && L.Map.addInitHook) {
      L.Map.addInitHook(function () { map = this; onMapReady(); });
    }
    document.addEventListener('DOMContentLoaded', () => setTimeout(setup, 60));
  })();

  return { sync, drawArc, updateTint };
})();
