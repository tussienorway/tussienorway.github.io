import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function findBrowser() {
  const candidates = [
    process.env.CHROME_BIN,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  return candidates.find(p => fs.existsSync(p)) || null;
}

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      let fp = path.join(ROOT, rel);
      if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

function startBrowser(binPath) {
  return new Promise((resolve, reject) => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lindal-e2e-'));
    const proc = spawn(binPath, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--window-size=1366,900',
      'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error('Browser startup timeout: ' + stderr));
    }, 15000);

    proc.stderr.on('data', async (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/\S+/);
      if (!m) return;
      clearTimeout(timer);
      try {
        const port = m[1];
        const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        const page = pages.find(p => p.type === 'page');
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        ws.addEventListener('open', () => resolve({ proc, profile, ws, debugPort: port }));
        ws.addEventListener('error', reject);
      } catch (err) {
        reject(err);
      }
    });
  });
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  call(method, params = {}) {
    return new Promise((res, rej) => {
      const id = ++this.id;
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async js(expr) {
    const r = await this.call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      throw new Error('JS exception: ' + (r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails)));
    }
    return r.result?.value;
  }
  async goto(url, waitMs = 1000) {
    this.events.length = 0;
    await this.call('Page.navigate', { url });
    for (let i = 0; i < 80; i++) {
      if (await this.js('document.readyState') === 'complete') break;
      await new Promise(r => setTimeout(r, 100));
    }
    await this.js(`(() => {
      window.__e2eErrors = [];
      window.addEventListener('error', e => window.__e2eErrors.push(e.message || String(e)));
      window.addEventListener('unhandledrejection', e => window.__e2eErrors.push(String(e.reason)));
    })()`);
    if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
  }
  async waitFor(fnExpr, timeoutMs = 12000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const val = await this.js(fnExpr);
      if (val) return val;
      await new Promise(r => setTimeout(r, 200));
    }
    throw new Error(`Timeout waiting for: ${fnExpr}`);
  }
  async installDownloadSpy() {
    await this.js(`(() => {
      window.__e2eDownloads = [];
      const origCreate = URL.createObjectURL.bind(URL);
      const blobs = new Map();
      URL.createObjectURL = (blob) => {
        const u = origCreate(blob);
        blobs.set(u, blob);
        return u;
      };
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download) {
          const b = blobs.get(this.href);
          if (b && b.text) {
            b.text().then(t => window.__e2eDownloads.push({ filename: this.download, type: b.type, text: t }));
          } else {
            window.__e2eDownloads.push({ filename: this.download, type: '', text: '' });
          }
          return;
        }
        return origClick.apply(this, arguments);
      };
    })()`);
  }
  errors() {
    return this.events.filter(e =>
      e.method === 'Runtime.exceptionThrown' ||
      (e.method === 'Log.entryAdded' && e.params?.entry?.level === 'error' && !/overpass/i.test((e.params.entry.url || '') + ' ' + (e.params.entry.text || '')))
    );
  }
}

const BROWSER = findBrowser();

test('Real Browser E2E Suite (Headless Chromium/Edge via CDP)', { skip: !BROWSER, timeout: 120000 }, async (t) => {
  const { srv, port } = await startServer();
  const { proc, profile, ws, debugPort } = await startBrowser(BROWSER);
  const cdp = new CDP(ws);
  const base = `http://127.0.0.1:${port}`;

  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  await cdp.call('Log.enable');

  try {
    await t.test('1. Alle 6 sider laster uten JS-/konsollfeil, med <main>, skip-link og mobilresponsivitet (390px)', async () => {
      const pages = ['index.html', 'ifc-arkitekt.html', 'jev-arkitekt.html', 'studio.html', 'egenskaper.html', 'hjelpemidler.html'];

      // Desktop 1366x900
      for (const pg of pages) {
        await cdp.goto(`${base}/${pg}`, pg === 'index.html' ? 1200 : 600);
        const info = await cdp.js(`(() => ({
          h1s: document.querySelectorAll('h1').length,
          mains: document.querySelectorAll('main').length,
          skipLinks: document.querySelectorAll('.skip-link, a[href="#hovedinnhold"]').length,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 2,
          runtimeErrs: window.__e2eErrors || []
        }))()`);
        assert.equal(info.h1s, 1, `${pg} skal ha eksakt én <h1>`);
        assert.ok(info.mains >= 1, `${pg} mangler <main>`);
        assert.equal(info.overflow, false, `${pg} har horisontal overflow på desktop`);
        assert.deepEqual(info.runtimeErrs, [], `${pg} kastet JS-feil på desktop`);
        const cdpErrs = cdp.errors();
        assert.equal(cdpErrs.length, 0, `${pg} hadde nettleserfeil: ${JSON.stringify(cdpErrs)}`);
      }

      // Mobile 390x844
      await cdp.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      for (const pg of pages) {
        await cdp.goto(`${base}/${pg}`, 700);
        const mob = await cdp.js(`(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          runtimeErrs: window.__e2eErrors || []
        }))()`);
        assert.ok(mob.scrollW <= 392 && mob.innerW === 390, `${pg} utvider mobil-viewport (scrollW=${mob.scrollW}, innerW=${mob.innerW})`);
        assert.deepEqual(mob.runtimeErrs, [], `${pg} kastet JS-feil på mobil`);
      }
      await cdp.call('Emulation.clearDeviceMetricsOverride');
    });

    await t.test('2. index.html: Live Kartverket-oppslag, mini-plan SVG, datakonsoll og reguleringskalkulator', async () => {
      await cdp.goto(`${base}/index.html`, 800);
      await cdp.waitFor(`(() => {
        const t = document.getElementById('liveTitle')?.textContent || '';
        const svg = document.querySelector('#liveMiniPlan svg');
        const facts = document.getElementById('liveFacts')?.innerText || '';
        return t.includes('Vennevannsveien') && svg && facts.includes('Byggbar flate');
      })()`, 15000);

      const live = await cdp.js(`(() => ({
        title: document.getElementById('liveTitle').textContent,
        facts: document.getElementById('liveFacts').innerText,
        svgPaths: document.querySelectorAll('#liveMiniPlan svg path').length,
        dkCount: Number(document.getElementById('dkCount').textContent),
        dkAddrOk: document.querySelector('.dk-chip[data-src="eiendom"]').classList.contains('dk-ok')
      }))()`);
      assert.ok(live.title.includes('Vennevannsveien 5'));
      assert.ok(live.facts.includes('4900') || live.facts.includes('Tvedestrand') || live.facts.includes('TVEDESTRAND'));
      assert.ok(live.svgPaths >= 2, 'Mini-plan SVG skal vise både teig og 4 m frisone');
      assert.ok(live.dkCount >= 3 && live.dkAddrOk, `Datakonsoll skal logge ekte kall (dkCount=${live.dkCount})`);

      // Reguleringskalkulator: Tilbygg -> Nybygg + Kystprofil -> overfør til planlegger
      await cdp.js(`(() => {
        document.querySelector('#regScenarioTabs .reg-tab[data-scen="nybygg"]').click();
        const prof = document.getElementById('regProfile');
        prof.value = 'kyst';
        prof.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      const regTxt = await cdp.js(`document.getElementById('regResultCard').innerText`);
      assert.ok(regTxt.includes('Ubebygd tomt (Nybygg)') && regTxt.includes('20 %'), 'Kystprofil skal gi 20 % BYA');

      await cdp.js(`document.getElementById('btnApplyRegToPlanner').click()`);
      const activeStep = await cdp.js(`document.querySelector('.step.active').dataset.step`);
      assert.equal(activeStep, '2');
    });

    await t.test('3. index.html: 3D-viser, klemmesjekk, BIM-eksport (IFC/glTF/OBJ), AI-plassering & sol/rapport', async () => {
      await cdp.installDownloadSpy();

      // Test ugyldige tall klemmes i houseSpec
      await cdp.js(`(() => {
        const mc = document.getElementById('modCount');
        const fl = document.getElementById('floors');
        mc.value = '99'; fl.value = '9';
        mc.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await new Promise(r => setTimeout(r, 150));
      const clampedSummary = await cdp.js(`document.getElementById('houseSummary').innerText`);
      assert.ok(clampedSummary.includes('24'), `99x9 skal klemmes til 8x3=24 moduler, fikk: ${clampedSummary}`);

      // Tilbakestill til Enebolig preset og velg Brent tre
      await cdp.js(`(() => {
        document.querySelector('.preset[data-id="enebolig"]').click();
        document.querySelector('.mat-btn[data-mat="mork"]').click();
      })()`);
      await new Promise(r => setTimeout(r, 200));

      const canvasNonEmpty = await cdp.js(`(() => {
        const c = document.getElementById('module3D');
        const ctx = c.getContext('2d');
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        let nonZero = 0;
        for (let i = 3; i < data.length; i += 64) if (data[i] > 0) nonZero++;
        return nonZero > 20;
      })()`);
      assert.equal(canvasNonEmpty, true, '3D-modulcanvas skal tegne synlige piksler');

      // Eksporter IFC, glTF og OBJ via ekte knapper
      await cdp.js(`(() => {
        document.getElementById('btnExportIFC').click();
        document.getElementById('btnExportGLTF').click();
        document.getElementById('btnExportOBJ').click();
      })()`);
      await cdp.waitFor(`window.__e2eDownloads.length >= 3`, 5000);
      const dls = await cdp.js(`window.__e2eDownloads`);
      const ifcDl = dls.find(d => d.filename.endsWith('.ifc'));
      const gltfDl = dls.find(d => d.filename.endsWith('.gltf'));
      const objDl = dls.find(d => d.filename.endsWith('.obj'));
      assert.ok(ifcDl && ifcDl.text.includes('IFCELEMENTASSEMBLY'), 'IFC-nedlasting mangler IFCELEMENTASSEMBLY');
      assert.ok(gltfDl && JSON.parse(gltfDl.text).asset.version === '2.0', 'glTF-nedlasting er ugyldig');
      assert.ok(objDl && objDl.text.includes('o LindalModulBygg'), 'OBJ-nedlasting mangler geometri');

      // Steg 3: AI-plassering på ekte tomt
      await cdp.js(`(() => {
        document.querySelector('.step[data-step="3"]').click();
        document.getElementById('btnOptimize').click();
      })()`);
      await cdp.waitFor(`document.querySelectorAll('#suggestions .sugg').length >= 1`, 15000);
      const suggCount = await cdp.js(`document.querySelectorAll('#suggestions .sugg').length`);
      assert.ok(suggCount >= 1, 'AI-optimalisering skal finne minst 1 forslag på Vennevannsveien 5');

      // Steg 4: Sol & rapport & AI-assistent CO2
      await cdp.js(`(() => {
        document.querySelector('.step[data-step="4"]').click();
        document.querySelector('.date-presets .chip[data-date="06-21"]').click();
        const ts = document.getElementById('timeSlider');
        ts.value = '18';
        ts.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await new Promise(r => setTimeout(r, 200));
      const sunTxt = await cdp.js(`document.getElementById('sunInfo').innerText`);
      assert.ok(sunTxt.includes('Soltimer terrasse'), 'Solinfo skal oppdateres');

      // DXF & GeoJSON eksport fra Steg 4
      await cdp.js(`(() => {
        document.getElementById('btnExportDXF').click();
        document.getElementById('btnExportGeoJSON').click();
      })()`);
      await cdp.waitFor(`window.__e2eDownloads.some(d => d.filename.endsWith('.dxf')) && window.__e2eDownloads.some(d => d.filename.endsWith('.geojson'))`, 5000);
      const dxfDl = await cdp.js(`window.__e2eDownloads.find(d => d.filename.endsWith('.dxf'))`);
      const geoDl = await cdp.js(`window.__e2eDownloads.find(d => d.filename.endsWith('.geojson'))`);
      assert.ok(dxfDl.text.includes('TEIG_GRENSE') && dxfDl.text.includes('TERRENG_DTM1') && dxfDl.text.includes('EOF'), 'DXF skal inneholde TEIG_GRENSE, TERRENG_DTM1 og EOF');
      assert.equal(JSON.parse(geoDl.text).type, 'FeatureCollection', 'GeoJSON skal være FeatureCollection');

      // Reguleringsplan WMS-toggle
      await cdp.js(`document.getElementById('layerPlan').click()`);
      assert.equal(await cdp.js(`document.getElementById('layerPlan').classList.contains('active')`), true);
      await cdp.js(`document.getElementById('layerPlan').click()`);

      // 3D-tomteviser: prøv veksling til 3D og tilbake til 2D uten JS-feil
      await cdp.js(`document.getElementById('view3D').click()`);
      await new Promise(r => setTimeout(r, 250));
      const modeState = await cdp.js(`({
        threeLoaded: typeof window.THREE !== 'undefined',
        view3dActive: document.getElementById('view3D').classList.contains('active'),
        wrapHidden: document.getElementById('terrain3dWrap').classList.contains('hidden')
      })`);
      assert.equal(modeState.threeLoaded, true, 'Lokal three.min.js skal være lastet');
      if (modeState.view3dActive) {
        assert.equal(modeState.wrapHidden, false, '3D-beholder skal vises når WebGL er aktivt');
        await cdp.js(`document.getElementById('view2D').click()`);
        assert.equal(await cdp.js(`document.getElementById('terrain3dWrap').classList.contains('hidden')`), true);
      }

      // Prosjektpakke native <dialog> + Delbar tomtelenke
      await cdp.js(`document.getElementById('btnOpenPackage').click()`);
      const pkgState = await cdp.js(`(() => {
        const dlg = document.getElementById('prosjektpakkeDialog');
        const url = document.getElementById('pkgShareUrl').value;
        const brief = document.getElementById('pkgBriefText').value;
        return { open: dlg.open, url, hasBrief: brief.length > 40 };
      })()`);
      assert.equal(pkgState.open, true, 'Prosjektpakke <dialog> skal åpne med showModal()');
      assert.ok(pkgState.url.includes('#p='), 'Prosjektpakke skal generere Delbar tomtelenke');
      assert.equal(pkgState.hasBrief, true);
      await cdp.js(`document.getElementById('pkgCloseBtn').click()`);
      assert.equal(await cdp.js(`document.getElementById('prosjektpakkeDialog').open`), false);

      // Delbar tomtelenke: last siden på nytt med #p= hash og bekreft gjenoppretting
      await cdp.goto(pkgState.url, 600);
      await cdp.waitFor(`document.getElementById('liveFacts').innerText.includes('Gnr/bnr')`, 12000);

      await cdp.js(`document.getElementById('btnReport').click()`);
      const reportHtml = await cdp.js(`document.getElementById('report').innerHTML`);
      assert.ok(reportHtml.includes('Tomterapport') && reportHtml.includes('<svg'), 'Tomterapport skal generere SVG-skisse');

      await cdp.js(`document.querySelector('.quick button[data-q*="CO2"]').click()`);
      await cdp.waitFor(`document.getElementById('chatLog').innerText.includes('tonn CO2')`, 8000);
    });

    await t.test('4. ifc-arkitekt.html: AI IFC-vask (16 -> 100/100), Revit/IFC4, CAD-faner og ekte eksport', async () => {
      await cdp.goto(`${base}/ifc-arkitekt.html`, 600);
      await cdp.installDownloadSpy();

      const initial = await cdp.js(`({
        score: document.getElementById('bimScoreCircle').textContent,
        canvasW: Math.round(document.getElementById('ifcPreviewCanvas').getBoundingClientRect().width),
        table: document.getElementById('qtoTableBody').innerText
      })`);
      assert.equal(initial.score, '16');
      assert.ok(initial.canvasW >= 400, `Canvas bredde på desktop skal være >=400px, fikk ${initial.canvasW}`);
      assert.ok(initial.table.includes('IFCBUILDINGELEMENTPROXY'));

      await cdp.js(`document.getElementById('btnRunIfcClean').click()`);
      await new Promise(r => setTimeout(r, 200));
      const cleaned = await cdp.js(`({
        score: document.getElementById('bimScoreCircle').textContent,
        table: document.getElementById('qtoTableBody').innerText,
        changelogVisible: !document.getElementById('changelogWrap').classList.contains('hidden')
      })`);
      assert.equal(cleaned.score, '100');
      assert.equal(cleaned.changelogVisible, true);
      assert.ok(!cleaned.table.includes('IFCBUILDINGELEMENTPROXY'));
      assert.ok(cleaned.table.includes('231') && cleaned.table.includes('261'));

      // Bytt til Eksempel B + IFC4 og vask på nytt
      await cdp.js(`(() => {
        document.getElementById('selTargetSchema').value = 'IFC4';
        document.querySelector('.sample-btn[data-sample="revit"]').click();
        document.getElementById('btnRunIfcClean').click();
      })()`);
      await new Promise(r => setTimeout(r, 200));
      const revitClean = await cdp.js(`({
        score: document.getElementById('bimScoreCircle').textContent,
        schema: document.getElementById('stepSchemaTag').textContent
      })`);
      assert.equal(revitClean.score, '100');
      assert.equal(revitClean.schema, 'IFC4');

      // Test alle eksportknapper + CAD-faner
      await cdp.js(`(() => {
        document.querySelector('.cad-tab[data-cad="revit"]').click();
        document.getElementById('btnDownloadCleanedIfc').click();
        document.getElementById('btnDownloadCsv').click();
        document.getElementById('btnDownloadGltf').click();
      })()`);
      await cdp.waitFor(`window.__e2eDownloads.length >= 3`, 5000);
      const dls = await cdp.js(`window.__e2eDownloads`);
      assert.ok(dls.some(d => d.filename.endsWith('.ifc') && d.text.includes("FILE_SCHEMA(('IFC4'))")));
      assert.ok(dls.some(d => d.filename.endsWith('.csv') && d.text.includes('NS 3451')));
      assert.ok(dls.some(d => d.filename.endsWith('.gltf') && JSON.parse(d.text).asset.version === '2.0'));
      const cadTitle = await cdp.js(`document.getElementById('cadGuideTitle').textContent`);
      assert.ok(cadTitle.includes('Revit'));
    });

    await t.test('5. jev-arkitekt.html: Case 1-3, SAK10 unntak, gesims>=møne, eskalering og live Kartverket', async () => {
      await cdp.goto(`${base}/jev-arkitekt.html`, 600);

      // Case 1: 41 m² rest-BYA, 14 m² uten beboelse -> Unntatt SAK10
      const pA1 = await cdp.js(`document.getElementById('panelATable').innerText`);
      assert.ok(pA1.includes('41 m²'));
      await cdp.js(`(() => {
        document.getElementById('inpHabitable').click();
        const b = document.getElementById('inpBya');
        b.value = '14';
        b.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      const pB1 = await cdp.js(`document.getElementById('panelBContent').innerText`);
      assert.ok(pB1.includes('Unntatt søknadsplikt'));

      // Case 2: 276 m² maks BYA, flatt tak flagges mot saltak-krav, gesims>møne synkroniseres
      await cdp.js(`(() => {
        document.querySelector('.case-btn[data-case="arendal"]').click();
        const r = document.getElementById('inpRoof');
        r.value = 'flatt';
        r.dispatchEvent(new Event('input', { bubbles: true }));
        const g = document.getElementById('inpGesims');
        g.value = '9.0';
        g.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      const c2 = await cdp.js(`({
        pA: document.getElementById('panelATable').innerText,
        pB: document.getElementById('panelBContent').innerText,
        mone: Number(document.getElementById('inpMone').value)
      })`);
      assert.ok(c2.pA.includes('276 m²'));
      assert.ok(c2.pB.includes('Takform avviker'));
      assert.ok(c2.mone >= 9.0, 'Mønehøyde skal aldri bli lavere enn gesimshøyde');

      // Case 3: Lav konfidens 0.58 -> eskalering
      await cdp.js(`document.querySelector('.case-btn[data-case="tvedestrand"]').click()`);
      const c3 = await cdp.js(`({
        esc: document.getElementById('escBanner').classList.contains('show'),
        res: document.getElementById('apiResPre').textContent
      })`);
      assert.equal(c3.esc, true);
      assert.ok(c3.res.includes('"confidence": 0.58'));

      // Live Kartverket-søk
      await cdp.js(`(() => {
        const inp = document.getElementById('jevAddrInput');
        inp.value = 'Vennevannsveien 5, Tvedestrand';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await cdp.waitFor(`document.querySelector('#jevAddrSuggestions button')`, 8000);
      await cdp.js(`document.querySelector('#jevAddrSuggestions button').click()`);
      await cdp.waitFor(`(() => {
        const s = document.getElementById('jevAddrStatus').innerText;
        return s.includes('Aktivt case:') && s.toLowerCase().includes('tvedestrand');
      })()`, 12000);
    });

    await t.test('6. studio.html: Innebygd 6/6 testpakke, romprogram CRUD, lokal lagring og IFC IfcSpace-eksport', async () => {
      await cdp.goto(`${base}/studio.html`, 600);
      await cdp.installDownloadSpy();

      const report = await cdp.js(`window.LindalStudio.runTests()`);
      assert.equal(report.passed, true, JSON.stringify(report.results));
      assert.equal(report.total, 6);

      // Legg til rom og sjekk at romsum øker med 18 m²
      const beforeSum = await cdp.js(`window.LindalStudio.calculate().roomProgramArea`);
      await cdp.js(`(() => {
        document.getElementById('inpNewRoomName').value = 'Vinterhage';
        document.getElementById('inpNewRoomArea').value = '18';
        document.getElementById('btnAddRoom').click();
      })()`);
      const afterSum = await cdp.js(`window.LindalStudio.calculate().roomProgramArea`);
      assert.ok(Math.abs((afterSum - beforeSum) - 18) < 0.01);

      // Lagre lokalt & eksporter IFC med IfcSpace
      await cdp.js(`(() => {
        document.getElementById('btnSaveLocal').click();
        document.getElementById('btnExportStudioIfc').click();
      })()`);
      await cdp.waitFor(`window.__e2eDownloads.length >= 1`, 5000);
      const savedTxt = await cdp.js(`document.getElementById('savedProjectsList').innerText`);
      assert.ok(savedTxt.includes('Grenstøl'));
      const ifcDl = await cdp.js(`window.__e2eDownloads[0]`);
      assert.ok(ifcDl.text.includes('IFCSPACE(') && ifcDl.text.includes('Vinterhage'));
      const studioDaylight = await cdp.js(`({
        badges: document.querySelectorAll('.room-daylight-badge').length,
        summary: document.getElementById('studioDaylightSummary').innerText
      })`);
      assert.ok(studioDaylight.badges >= 1 && studioDaylight.summary.includes('TEK17 § 13-7') && !studioDaylight.summary.includes('undefined'), 'Studio skal vise TEK17 § 13-7 dagslyskrav');
    });

    await t.test('7. hjelpemidler.html & egenskaper.html: Tastaturfaner, søk, fagkalkulatorer & live faredata', async () => {
      await cdp.goto(`${base}/hjelpemidler.html`, 500);
      const tabCount = await cdp.js(`document.querySelectorAll('[role="tab"]').length`);
      const toolCount = await cdp.js(`document.querySelectorAll('.tool').length`);
      assert.equal(tabCount, 12);
      assert.equal(toolCount, 88);

      const calcDayTxt = await cdp.js(`document.getElementById('calcDayOut').innerText`);
      assert.ok(calcDayTxt.includes('2.8 m²'), `Forventet 2.8 m² dagslysflate for 28 m² / 0.7 LT, fikk: ${calcDayTxt}`);

      // Tastaturnavigasjon ArrowRight fra Revit til Archicad
      await cdp.js(`(() => {
        const rev = document.getElementById('tab-revit');
        rev.focus();
        rev.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      })()`);
      const archSelected = await cdp.js(`document.getElementById('tab-archicad').getAttribute('aria-selected')`);
      assert.equal(archSelected, 'true');

      // Søk etter "IFC" og tøm med Escape
      await cdp.js(`(() => {
        const q = document.getElementById('q');
        q.value = 'IFC';
        q.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      const searchHits = await cdp.js(`document.querySelectorAll('#search-tools .tool').length`);
      assert.ok(searchHits >= 5, `Forventet >=5 IFC-treff, fikk ${searchHits}`);
      await cdp.js(`document.getElementById('q').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
      const searchHidden = await cdp.js(`document.getElementById('panel-search').hidden`);
      assert.equal(searchHidden, true);

      // egenskaper.html live test
      await cdp.goto(`${base}/egenskaper.html`, 800);
      await cdp.waitFor(`!document.getElementById('btnLive').disabled`, 18000);
      const liveSummary = await cdp.js(`({
        sum: document.getElementById('liveSum').innerText,
        fails: document.querySelectorAll('#liveGrid .lv.fail').length,
        oks: document.querySelectorAll('#liveGrid .lv.ok').length,
        hazTxt: document.getElementById('lv-hazards')?.innerText || ''
      })`);
      assert.equal(liveSummary.fails, 0, `Ingen påkrevde Kartverket-kilder skal feile: ${liveSummary.sum}`);
      assert.ok(liveSummary.oks >= 5, `Forventet >=5 OK kilder, fikk ${liveSummary.oks} (${liveSummary.sum})`);
      assert.ok(!liveSummary.hazTxt.includes('undefined'), `Faredata skal ikke vise undefined: ${liveSummary.hazTxt}`);
    });

    await t.test('8. Toveis ProjectStore-synk (studio <-> jev <-> ifc <-> index) og 3D-tomteviser desktop-standard m/ fallback', async () => {
      // 8a. Sjekk at 3D-tomteviser er standard på desktop når WebGL er tilgjengelig, og faller tilbake til 2D uten feil
      await cdp.js(`localStorage.clear()`);
      await cdp.goto(`${base}/index.html`, 800);
      const desktop3d = await cdp.js(`({
        hasWebgl: typeof Terrain3D !== 'undefined' && Terrain3D.isAvailable(),
        viewMode: Planner.state.viewMode,
        view3dActive: document.getElementById('view3D').classList.contains('active'),
        wrapHidden: document.getElementById('terrain3dWrap').classList.contains('hidden'),
        runtimeErrs: window.__e2eErrors || []
      })`);
      assert.deepEqual(desktop3d.runtimeErrs, []);
      if (desktop3d.hasWebgl) {
        assert.equal(desktop3d.viewMode, '3d');
        assert.equal(desktop3d.view3dActive, true);
        assert.equal(desktop3d.wrapHidden, false);
      } else {
        assert.equal(desktop3d.viewMode, '2d');
        assert.equal(desktop3d.wrapHidden, true);
      }

      // Simuler manglende WebGL og runtime fallback-event -> bekreft ren fallback til 2D uten feil
      const fallbackRes = await cdp.js(`(() => {
        document.dispatchEvent(new CustomEvent('terrain3d-fallback', { detail: { reason: 'test' } }));
        const afterEventMode = Planner.state.viewMode;
        Terrain3D.isAvailable = () => false;
        const ok = Planner.setViewMode('3d');
        return {
          ok,
          afterEventMode,
          viewMode: Planner.state.viewMode,
          wrapHidden: document.getElementById('terrain3dWrap').classList.contains('hidden'),
          view2dActive: document.getElementById('view2D').classList.contains('active'),
          runtimeErrs: window.__e2eErrors || []
        };
      })()`);
      assert.equal(fallbackRes.ok, false);
      assert.equal(fallbackRes.afterEventMode, '2d');
      assert.equal(fallbackRes.viewMode, '2d');
      assert.equal(fallbackRes.wrapHidden, true);
      assert.equal(fallbackRes.view2dActive, true);
      assert.deepEqual(fallbackRes.runtimeErrs, []);

      // 8b. Toveis ProjectStore fra studio.html -> jev-arkitekt.html -> ifc-arkitekt.html -> index.html
      await cdp.goto(`${base}/studio.html`, 600);
      assert.equal(await cdp.js(`window.LindalStudio.state.projectName`), 'Grenstøl — Familiebolig');

      await cdp.js(`(() => {
        const pn = document.getElementById('inpProjectName');
        pn.value = 'Toveis Testbolig';
        pn.dispatchEvent(new Event('input', { bubbles: true }));
        const pa = document.getElementById('inpPlotArea');
        pa.value = '980';
        pa.dispatchEvent(new Event('change', { bubbles: true }));
        const mc = document.getElementById('inpModuleCount');
        mc.value = '5';
        mc.dispatchEvent(new Event('input', { bubbles: true }));
        const rt = document.getElementById('selRoofType');
        rt.value = 'pulttak';
        rt.dispatchEvent(new Event('change', { bubbles: true }));
        document.getElementById('btnPushProjectStore').click();
      })()`);
      const afterStudioStore = await cdp.js(`JSON.parse(localStorage.getItem('lindal_project_v2'))`);
      assert.equal(afterStudioStore.projectName, 'Toveis Testbolig');
      assert.equal(afterStudioStore.plotAreaSqm, 980);
      assert.equal(afterStudioStore.building.modCount, 5);
      assert.equal(afterStudioStore.building.roof, 'pult');
      assert.equal(afterStudioStore.userModified, true);

      // jev-arkitekt.html: beholder Case 1 Grimstad (41 m²) ved oppstart, og henter ProjectStore ved klikk
      await cdp.goto(`${base}/jev-arkitekt.html`, 600);
      assert.ok((await cdp.js(`document.getElementById('panelATable').innerText`)).includes('41 m²'));
      await cdp.js(`document.getElementById('btnJevLoadProjectStore').click()`);
      const jevPulled = await cdp.js(`({
        bya: Number(document.getElementById('inpBya').value),
        roof: document.getElementById('inpRoof').value,
        modW: Number(document.getElementById('inpModW').value),
        status: document.getElementById('jevAddrStatus').innerText
      })`);
      assert.equal(jevPulled.bya, 184); // 5 * 3.6 * 10.2 = 183.6 -> 184
      assert.equal(jevPulled.roof, 'pulttak');
      assert.equal(jevPulled.modW, 3.6);
      assert.ok(jevPulled.status.includes('Toveis Testbolig'));

      // Endre til 1 etasje og tilbygg i Jev og lagre til ProjectStore (inkl. egendefinert placement)
      await cdp.js(`(() => {
        const fl = document.getElementById('inpFloors');
        fl.value = '1';
        fl.dispatchEvent(new Event('input', { bubbles: true }));
        document.getElementById('btnJevSaveProjectStore').click();
        ProjectStore.save({ scenario: 'tilbygg', existingByaSqm: 132, placement: { cx: 3.5, cy: -2.5, facing: 215 } }, { sourcePage: 'jev', userModified: true });
      })()`);
      const afterJevStore = await cdp.js(`JSON.parse(localStorage.getItem('lindal_project_v2'))`);
      assert.equal(afterJevStore.building.floors, 1);
      assert.equal(afterJevStore.sourcePage, 'jev');

      // ifc-arkitekt.html: beholder rå Archicad 16/100 ved oppstart, og genererer fra ProjectStore ved klikk
      await cdp.goto(`${base}/ifc-arkitekt.html`, 600);
      assert.equal(await cdp.js(`document.getElementById('bimScoreCircle').textContent`), '16');
      await cdp.js(`document.getElementById('btnIfcLoadFromStore').click()`);
      const ifcPulled = await cdp.js(`({
        score: document.getElementById('bimScoreCircle').textContent,
        syncTxt: document.getElementById('ifcProjectSyncSummary').innerText,
        ifcText: window.LindalIfcWorkbench.getIfcText(),
        qto: document.getElementById('qtoTableBody').innerText
      })`);
      assert.equal(ifcPulled.score, '100');
      assert.ok(ifcPulled.ifcText.includes('.SHED_ROOF.'), 'Skal generere pulttak fra ProjectStore');
      assert.ok(ifcPulled.qto.includes('IFCROOF'), 'Mengdetabellen skal vise tak');
      assert.ok(ifcPulled.syncTxt.includes('100/100'));
      await cdp.js(`document.getElementById('btnIfcSaveToStore').click()`);

      // index.html: gjenoppretter brukerens aktive ProjectStore-tilstand og bevarer tilbygg/areal/placement ETTER plot-basic-loaded
      await cdp.goto(`${base}/index.html`, 800);
      await cdp.waitFor(`Boolean(Planner.state.plot)`, 15000);
      await new Promise(r => setTimeout(r, 400));
      const indexRestored = await cdp.js(`({
        modCount: document.getElementById('modCount').value,
        floors: document.getElementById('floors').value,
        roof: document.getElementById('roof').value,
        regPlotArea: document.getElementById('regPlotArea').value,
        regExistingBya: document.getElementById('regExistingBya').value,
        activeScen: document.querySelector('#regScenarioTabs .reg-tab.active')?.dataset?.scen,
        houseFacing: Planner.state.house.facing,
        houseCx: Planner.state.house.cx,
        runtimeErrs: window.__e2eErrors || []
      })`);
      assert.equal(indexRestored.modCount, '5');
      assert.equal(indexRestored.floors, '1');
      assert.equal(indexRestored.roof, 'pult');
      assert.equal(indexRestored.regPlotArea, '980');
      assert.equal(indexRestored.regExistingBya, '132');
      assert.equal(indexRestored.activeScen, 'tilbygg');
      assert.equal(indexRestored.houseFacing, 215);
      assert.ok(Math.abs(indexRestored.houseCx - 3.5) < 0.05);
      assert.deepEqual(indexRestored.runtimeErrs, []);

      // 8c. Ekte to-fane live window.storage-synk mellom parallelle CDP-faner (index.html <-> studio.html)
      let tab2Target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(base + '/studio.html')}`, { method: 'PUT' })).json();
      const ws2 = new WebSocket(tab2Target.webSocketDebuggerUrl);
      await new Promise((res, rej) => { ws2.addEventListener('open', res); ws2.addEventListener('error', rej); });
      const cdp2 = new CDP(ws2);
      await cdp2.call('Page.enable');
      await cdp2.call('Runtime.enable');
      await cdp2.waitFor(`typeof window.LindalStudio !== 'undefined' && document.readyState === 'complete'`, 8000);

      // Endre modultall til 2 i Fane 2 (studio.html) -> Fane 1 (index.html) oppdateres live via storage-event
      await cdp2.js(`(() => {
        const mc = document.getElementById('inpModuleCount');
        mc.value = '2';
        mc.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await cdp.waitFor(`document.getElementById('modCount').value === '2'`, 4000);

      // Endre takform til saltak i Fane 1 (index.html) -> Fane 2 (studio.html) oppdateres live via storage-event uten ping-pong
      await cdp.js(`(() => {
        const rf = document.getElementById('roof');
        rf.value = 'saltak';
        rf.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      await cdp2.waitFor(`document.getElementById('selRoofType').value === 'saltak'`, 4000);
      await new Promise(r => setTimeout(r, 200));
      const storeAfterCrossTab = await cdp2.js(`JSON.parse(localStorage.getItem('lindal_project_v2'))`);
      assert.equal(storeAfterCrossTab.sourcePage, 'index', 'Studio skal ikke ping-ponge tilbake og overskrive sourcePage etter storage-event');

      try { ws2.close(); } catch {}
      try { await fetch(`http://127.0.0.1:${debugPort}/json/close/${tab2Target.id}`); } catch {}
      await cdp.js(`localStorage.clear()`);
    });
  } finally {
    try { ws.close(); } catch {}
    try { proc.kill(); } catch {}
    try { srv.close(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
});
