/* Lindal Modul — live datakonsoll
 * Viser hvert oppslag siden gjør mot åpne API-er: kilde, endepunkt, tid og status.
 * Ingenting sendes noe sted; loggen lever bare i denne fana.
 */
(function () {
  'use strict';

  if (window.__lindalDataKonsoll) return;
  window.__lindalDataKonsoll = true;

  var MAX_ROWS = 120;

  // Kilde deteksjoneres på URL — samme endepunkter som js/geo.js og js/data.js bruker.
  var KILDER = [
    { key: 'adresse', ikon: '📍', navn: 'Adressesøk',         chip: 'Adresse',   re: /ws\.geonorge\.no\/adresser\// },
    { key: 'eiendom', ikon: '🏛', navn: 'Matrikkel eiendom',  chip: 'Matrikkel', re: /ws\.geonorge\.no\/eiendom\// },
    { key: 'hoyde',   ikon: '⛰', navn: 'DTM1 terreng',        chip: 'DTM1',      re: /ws\.geonorge\.no\/hoydedata\// },
    { key: 'bygg',    ikon: '🏘', navn: 'Matrikkelbygg (WFS)', chip: 'Bygg WFS',  re: /wfs\.geonorge\.no/ },
    { key: 'osm',     ikon: '🗺', navn: 'Overpass (OSM)',       chip: 'OSM',       re: /overpass(-api\.de|\.kumi\.systems)/ },
    { key: 'nve',     ikon: '🌊', navn: 'NVE Kvikkleire/Flom', chip: 'NVE',       re: /(kart|gis3)\.nve\.no/ },
    { key: 'ngu',     ikon: '☢', navn: 'NGU Radon',           chip: 'NGU',       re: /geo\.ngu\.no/ },
    { key: 'miljo',   ikon: '🔊', navn: 'Miljødir. Veistøy',   chip: 'Støy',      re: /kart\d*\.miljodirektoratet\.no/ },
    { key: 'ki',      ikon: '🤖', navn: 'AI-modell',           chip: 'AI',        re: /generativelanguage\.googleapis\.com/ }
  ];
  var FLIS_RE = /(cache\.kartverket\.no|arcgisonline\.com)/;

  var state = { kall: 0, ms: 0, feil: 0, fliser: 0, pause: false, kilder: {} };
  var el = { chips: {} };
  var klar = false;   // true når DOM-markupen er koblet på
  var ko = [];        // kall som kom før DOM var klar

  function klassifiser(url) {
    for (var i = 0; i < KILDER.length; i++) if (KILDER[i].re.test(url)) return KILDER[i];
    return null;
  }

  function fmtMs(ms) {
    if (ms < 1) return '<1 ms';
    if (ms < 1000) return Math.round(ms) + ' ms';
    return (ms / 1000).toFixed(1).replace('.', ',') + ' s';
  }

  function kortUrl(url) {
    try {
      var u = new URL(url, location.href);
      var p = u.pathname.length > 44 ? u.pathname.slice(0, 41) + '…' : u.pathname;
      return u.host + p;
    } catch (e) {
      return String(url).slice(0, 58);
    }
  }

  function oppdaterTeller() {
    if (!el.count) return;
    el.count.textContent = state.kall;
    if (el.ms) el.ms.textContent = state.ms >= 1000 ? (state.ms / 1000).toFixed(1).replace('.', ',') + ' s' : state.ms + ' ms';
    if (el.feil) el.feil.textContent = state.feil;
    if (el.flis) el.flis.textContent = state.fliser;
  }

  function merkChip(kilde, ok, ms) {
    var c = el.chips && el.chips[kilde.key];
    if (!c) return;
    var s = state.kilder[kilde.key] || (state.kilder[kilde.key] = { ok: 0, feil: 0, ms: 0 });
    if (ok) { s.ok++; s.ms = ms; } else { s.feil++; }
    c.classList.remove('dk-venter', 'dk-ok', 'dk-feil');
    c.classList.add(s.feil && !s.ok ? 'dk-feil' : 'dk-ok');
    var b = c.querySelector('b');
    if (b) b.textContent = s.ok ? fmtMs(s.ms) : (s.feil + ' feil');
    c.title = s.ok + ' vellykkede kall' + (s.feil ? ', ' + s.feil + ' feil' : '');
  }

  function leggTilRad(kilde, url, ms, ok, status) {
    if (state.pause || !el.log) return;
    var tom = el.log.querySelector('.dk-empty');
    if (tom) tom.remove();

    var li = document.createElement('li');
    li.className = 'dk-row ' + (ok ? 'dk-row-ok' : 'dk-row-feil');

    var k = document.createElement('span');
    k.className = 'dk-kilde';
    k.textContent = kilde.ikon + ' ' + kilde.navn;

    var u = document.createElement('span');
    u.className = 'dk-url';
    u.textContent = kortUrl(url);
    u.title = url;

    var t = document.createElement('span');
    t.className = 'dk-tid';
    t.textContent = ok ? fmtMs(ms) : (status || 'feil');

    li.appendChild(k);
    li.appendChild(u);
    li.appendChild(t);

    if (ok) {
      var a = document.createElement('a');
      a.className = 'dk-apne';
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = '↗';
      a.title = 'Åpne råsvaret fra ' + kilde.navn + ' i nytt felt';
      li.appendChild(a);
    }

    el.log.insertBefore(li, el.log.firstChild);
    while (el.log.children.length > MAX_ROWS) el.log.removeChild(el.log.lastChild);
  }

  function tegn(url, ms, ok, status) {
    var kilde = klassifiser(url);
    if (kilde) {
      merkChip(kilde, ok, ms);
      leggTilRad(kilde, url, ms, ok, status);
    } else if (FLIS_RE.test(url)) {
      state.fliser++;
    }
  }

  function logg(url, ms, ok, status) {
    state.kall++;
    state.ms += ms;
    if (!ok) state.feil++;
    if (!klar) {
      // Siden begynner å hente data før DOM er ferdig — legg kallene i kø.
      if (ko.length < 40) ko.push([url, ms, ok, status]);
      return;
    }
    tegn(url, ms, ok, status);
    oppdaterTeller();
  }

  // ---- hekt på fetch ----
  var origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      var p = origFetch.apply(this, arguments);
      p.then(function (res) {
        var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
        logg(url, t1 - t0, res.ok, res.status + ' ' + (res.statusText || ''));
      }, function (err) {
        var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
        logg(url, t1 - t0, false, 'nettverksfeil');
        throw err;
      });
      return p;
    };
  }

  // ---- tegning ----
  function init() {
    el.count = document.getElementById('dkCount');
    el.ms = document.getElementById('dkMs');
    el.feil = document.getElementById('dkFeil');
    el.flis = document.getElementById('dkFlis');
    el.log = document.getElementById('dkLog');
    if (!el.log) return;

    KILDER.forEach(function (k) {
      el.chips[k.key] = document.querySelector('.dk-chip[data-src="' + k.key + '"]');
    });

    var btnClear = document.getElementById('dkClear');
    if (btnClear) btnClear.addEventListener('click', function () {
      state.kall = 0; state.ms = 0; state.feil = 0; state.fliser = 0; state.kilder = {};
      Object.keys(el.chips).forEach(function (key) {
        var c = el.chips[key];
        if (!c) return;
        c.classList.remove('dk-ok', 'dk-feil');
        c.classList.add('dk-venter');
        var b = c.querySelector('b');
        if (b) b.textContent = 'venter';
        c.title = '';
      });
      el.log.innerHTML = '<li class="dk-empty">Loggen er tømt. Gjør et nytt oppslag for å se kallene.</li>';
      oppdaterTeller();
    });

    var btnPause = document.getElementById('dkPause');
    if (btnPause) btnPause.addEventListener('click', function () {
      state.pause = !state.pause;
      btnPause.textContent = state.pause ? '▶ Fortsett' : '❚❚ Pause';
      btnPause.classList.toggle('active', state.pause);
    });

    klar = true;
    for (var q = 0; q < ko.length; q++) tegn(ko[q][0], ko[q][1], ko[q][2], ko[q][3]);
    ko = [];
    oppdaterTeller();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
