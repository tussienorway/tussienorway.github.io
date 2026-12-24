// Klipper / Moonraker WiFi Uploader for Riss (Ender-3 V3 KE)
// tussienorway.github.io/3dprint

(function () {
  'use strict';

  const STORAGE_KEYS = {
    URL: 'riss_klipper_url',
    API_KEY: 'riss_klipper_apikey',
    AUTO_PRINT: 'riss_klipper_autoprint'
  };

  function getStoredUrl() {
    return localStorage.getItem(STORAGE_KEYS.URL) || '';
  }

  function getStoredApiKey() {
    return localStorage.getItem(STORAGE_KEYS.API_KEY) || '';
  }

  function getStoredAutoPrint() {
    return localStorage.getItem(STORAGE_KEYS.AUTO_PRINT) === 'true';
  }

  function normalizeUrl(rawUrl) {
    let u = (rawUrl || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) {
      u = 'http://' + u;
    }
    return u.replace(/\/+$/, '');
  }

  // Intercept G-code generation from Riss without triggering browser download dialog
  async function captureRissGcode() {
    const gcodeBtn = Array.from(document.querySelectorAll('button')).find(
      b => b.innerText.trim() === 'G-kode'
    );

    if (!gcodeBtn) {
      throw new Error('Fant ikke G-kode-knappen i Riss.');
    }

    if (gcodeBtn.disabled) {
      throw new Error('Ingen modell er valgt. Tegn en del eller velg en mal f\u00f8rst.');
    }

    return new Promise((resolve, reject) => {
      let timeoutId = null;
      let capturedBlob = null;
      const origCreate = URL.createObjectURL;
      const origClick = HTMLAnchorElement.prototype.click;

      timeoutId = setTimeout(() => {
        URL.createObjectURL = origCreate;
        HTMLAnchorElement.prototype.click = origClick;
        if (capturedBlob) {
          resolve(capturedBlob);
        } else {
          reject(new Error('Tidsavbrudd: Kunne ikke hente generert G-kode.'));
        }
      }, 1800);

      URL.createObjectURL = function (blob) {
        if (blob && (blob.type === 'text/plain' || blob.size > 100)) {
          capturedBlob = blob;
        }
        return origCreate.apply(this, arguments);
      };

      HTMLAnchorElement.prototype.click = function () {
        if (this.download && this.download.includes('.gcode')) {
          // Suppress default download
          return;
        }
        return origClick.apply(this, arguments);
      };

      try {
        gcodeBtn.click();
      } catch (err) {
        clearTimeout(timeoutId);
        URL.createObjectURL = origCreate;
        HTMLAnchorElement.prototype.click = origClick;
        reject(err);
        return;
      }

      setTimeout(() => {
        clearTimeout(timeoutId);
        URL.createObjectURL = origCreate;
        HTMLAnchorElement.prototype.click = origClick;
        if (capturedBlob) {
          resolve(capturedBlob);
        } else {
          reject(new Error('Ingen G-kode-fil ble generert.'));
        }
      }, 350);
    });
  }

  function getModelName() {
    const input = document.querySelector('input.min-h-11') ||
      document.querySelector('input:not([id^="klipper"]):not([type="file"]):not([type="range"]):not([type="checkbox"])');
    if (input && input.value.trim()) {
      return input.value.trim().replace(/[^a-zA-Z0-9_\-\u00C0-\u017F]+/g, '_') + '.gcode';
    }
    return 'riss-ke.gcode';
  }

  // UI Modal & Elements
  let modalEl = null;

  function createModal() {
    if (modalEl) return modalEl;

    const overlay = document.createElement('div');
    overlay.id = 'klipperModalOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'klipperModalTitle');
    overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 9999;
      background: rgba(10, 9, 8, 0.78);
      backdrop-filter: blur(4px);
      display: none; align-items: center; justify-content: center;
      padding: 16px; font-family: 'Outfit', system-ui, sans-serif;
      color: #ede6d8; box-sizing: border-box;
    `;

    overlay.innerHTML = `
      <div id="klipperModalCard" style="
        background: #181613; border: 1px solid #332e26; border-radius: 16px;
        width: 100%; max-width: 520px; box-shadow: 0 20px 48px rgba(0,0,0,0.6);
        overflow: hidden; display: flex; flex-direction: column; max-height: 90vh;
      ">
        <!-- Header -->
        <div style="padding: 18px 22px; border-bottom: 1px solid #2a261f; display: flex; align-items: center; justify-content: space-between; background: #1c1915;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 22px;">📡</span>
            <div>
              <h2 id="klipperModalTitle" style="margin: 0; font-size: 17px; font-weight: 600; color: #ede6d8;">Send til Klipper / Moonraker</h2>
              <p style="margin: 2px 0 0; font-size: 12px; color: #9c9486;">Ender-3 V3 KE tr&aring;dl&oslash;s opplasting over WiFi</p>
            </div>
          </div>
          <button id="klipperCloseBtn" type="button" aria-label="Lukk" style="
            background: transparent; border: 1px solid #383229; color: #a8a092;
            border-radius: 8px; width: 32px; height: 32px; display: flex;
            align-items: center; justify-content: center; cursor: pointer; font-size: 16px;
          ">&times;</button>
        </div>

        <!-- Body -->
        <div style="padding: 20px 22px; overflow-y: auto; display: flex; flex-direction: column; gap: 16px;">
          <!-- Printer URL -->
          <div>
            <label for="klipperPrinterUrl" style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: #d6cebf;">
              Printer-adresse (IP eller vertsnavn):
            </label>
            <div style="display: flex; gap: 8px;">
              <input id="klipperPrinterUrl" type="text" placeholder="f.eks. http://192.168.1.120 eller ender3v3ke.local" style="
                flex: 1; background: #12100e; border: 1px solid #383229; border-radius: 8px;
                padding: 10px 12px; color: #ede6d8; font-size: 14px; font-family: inherit;
              " />
              <button id="klipperTestBtn" type="button" style="
                background: #25211b; border: 1px solid #443c31; color: #ede6d8;
                border-radius: 8px; padding: 0 14px; font-size: 13px; font-weight: 500;
                cursor: pointer; white-space: nowrap; transition: background 0.15s;
              ">Test</button>
            </div>
            <p style="margin: 5px 0 0; font-size: 11px; color: #857d70;">
              Standard er port 80 (Mainsail/Fluidd/Nginx) eller port 7125 (Moonraker direkte).
            </p>
          </div>

          <!-- API Key (optional) -->
          <div>
            <label for="klipperApiKey" style="display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; color: #d6cebf;">
              Moonraker API-n&oslash;kkel <span style="font-weight: 400; color: #857d70;">(valgfritt):</span>
            </label>
            <input id="klipperApiKey" type="password" placeholder="La st&aring; tom hvis ikke autentisering er p&aring;krevd" style="
              width: 100%; box-sizing: border-box; background: #12100e; border: 1px solid #383229;
              border-radius: 8px; padding: 9px 12px; color: #ede6d8; font-size: 13px; font-family: inherit;
            " />
          </div>

          <!-- Connection Status Badge -->
          <div id="klipperStatusBox" style="
            background: #13110f; border: 1px solid #2e2922; border-radius: 10px;
            padding: 12px 14px; font-size: 13px; display: flex; align-items: center; gap: 10px;
          ">
            <span id="klipperStatusDot" style="width: 10px; height: 10px; border-radius: 50%; background: #6b6355; flex-shrink: 0;"></span>
            <span id="klipperStatusMsg" style="color: #a8a092;">Ikke tilkoblet. Trykk &laquo;Test&raquo; for &aring; kontrollere kontakten med printeren.</span>
          </div>

          <!-- Filename & Options -->
          <div style="background: #14120f; border: 1px solid #28241e; border-radius: 10px; padding: 12px 14px;">
            <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 500; color: #a8a092;">G-kode filnavn:</span>
              <code id="klipperFileName" style="font-family: ui-monospace, monospace; font-size: 12px; color: #e2a04a;">riss-ke.gcode</code>
            </div>
            <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; color: #d6cebf; user-select: none;">
              <input id="klipperAutoPrintCheck" type="checkbox" style="accent-color: #e2a04a; width: 16px; height: 16px;" />
              <span>Start utskrift automatisk etter opplasting</span>
            </label>
          </div>

          <!-- Error / Notice Info -->
          <div id="klipperNoticeBox" style="
            display: none; background: #221510; border: 1px solid #552815; border-radius: 10px;
            padding: 12px 14px; font-size: 12px; line-height: 1.5; color: #f2a88d;
          "></div>

          <!-- Actions -->
          <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 4px;">
            <button id="klipperUploadBtn" type="button" style="
              background: #e2a04a; border: none; color: #12100e; font-size: 15px;
              font-weight: 600; border-radius: 10px; padding: 12px; cursor: pointer;
              display: flex; align-items: center; justify-content: center; gap: 8px;
              transition: opacity 0.15s, transform 0.05s;
            ">
              <span>🚀</span> Last opp G-kode til printer
            </button>

            <button id="klipperCurlBtn" type="button" style="
              background: transparent; border: 1px solid #383229; color: #a8a092;
              font-size: 12px; border-radius: 8px; padding: 8px; cursor: pointer;
            ">
              📋 Kopier curl-kommando for terminal
            </button>
          </div>

          <!-- Help / CORS info -->
          <details style="font-size: 12px; color: #857d70; line-height: 1.5; border-top: 1px solid #26221b; padding-top: 10px;">
            <summary style="cursor: pointer; color: #a8a092; font-weight: 500;">Tips om Klipper, WiFi og CORS p&aring; Ender-3 V3 KE</summary>
            <p style="margin: 8px 0 4px;">
              <strong>Slik finner du IP:</strong> P&aring; Ender-3 V3 KE sin skjerm trykker du p&aring; Innstillinger &rarr; Nettverk for &aring; lese av IP-adressen (f.eks. <code>192.168.1.120</code>).
            </p>
            <p style="margin: 4px 0 0;">
              <strong>CORS-feil:</strong> Hvis nettleseren blokkerer kallet, legg til f&oslash;lgende i <code>moonraker.conf</code> under <code>[authorization]</code>:
              <br /><code style="display:block;background:#0d0c0a;padding:6px;margin-top:4px;border-radius:4px;color:#e2a04a;">cors_domains: *</code>
            </p>
          </details>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    modalEl = overlay;

    // Attach event listeners
    overlay.querySelector('#klipperCloseBtn').addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay.style.display === 'flex') {
        closeModal();
      }
    });

    const urlInput = overlay.querySelector('#klipperPrinterUrl');
    const apiInput = overlay.querySelector('#klipperApiKey');
    const autoPrintCheck = overlay.querySelector('#klipperAutoPrintCheck');

    urlInput.value = getStoredUrl();
    apiInput.value = getStoredApiKey();
    autoPrintCheck.checked = getStoredAutoPrint();

    urlInput.addEventListener('change', () => {
      localStorage.setItem(STORAGE_KEYS.URL, normalizeUrl(urlInput.value));
    });

    apiInput.addEventListener('change', () => {
      localStorage.setItem(STORAGE_KEYS.API_KEY, apiInput.value.trim());
    });

    autoPrintCheck.addEventListener('change', () => {
      localStorage.setItem(STORAGE_KEYS.AUTO_PRINT, String(autoPrintCheck.checked));
    });

    overlay.querySelector('#klipperTestBtn').addEventListener('click', handleTestConnection);
    overlay.querySelector('#klipperUploadBtn').addEventListener('click', handleUpload);
    overlay.querySelector('#klipperCurlBtn').addEventListener('click', handleCopyCurl);

    return overlay;
  }

  function openModal() {
    const m = createModal();
    const fileNameEl = m.querySelector('#klipperFileName');
    if (fileNameEl) {
      fileNameEl.textContent = getModelName();
    }
    m.style.display = 'flex';
    m.querySelector('#klipperPrinterUrl').focus();
  }

  function closeModal() {
    if (modalEl) {
      modalEl.style.display = 'none';
    }
  }

  function setStatus(type, message) {
    if (!modalEl) return;
    const dot = modalEl.querySelector('#klipperStatusDot');
    const msg = modalEl.querySelector('#klipperStatusMsg');

    const colors = {
      idle: '#6b6355',
      loading: '#e2a04a',
      success: '#4ade80',
      error: '#f87171'
    };

    dot.style.background = colors[type] || colors.idle;
    msg.textContent = message;
    msg.style.color = type === 'error' ? '#fca5a5' : (type === 'success' ? '#86efac' : '#a8a092');
  }

  function showNotice(html) {
    if (!modalEl) return;
    const box = modalEl.querySelector('#klipperNoticeBox');
    if (html) {
      box.innerHTML = html;
      box.style.display = 'block';
    } else {
      box.style.display = 'none';
    }
  }

  async function handleTestConnection() {
    const rawUrl = modalEl.querySelector('#klipperPrinterUrl').value;
    const url = normalizeUrl(rawUrl);
    const apiKey = modalEl.querySelector('#klipperApiKey').value.trim();

    if (!url) {
      setStatus('error', 'Vennligst skriv inn printerens IP eller adresse.');
      return;
    }

    localStorage.setItem(STORAGE_KEYS.URL, url);
    setStatus('loading', 'Tester kontakt med Moonraker...');
    showNotice(null);

    const headers = {};
    if (apiKey) headers['X-Api-Key'] = apiKey;

    try {
      const res = await fetch(`${url}/server/info`, {
        method: 'GET',
        headers
      });

      if (!res.ok) {
        throw new Error(`Server svarte med status ${res.status} (${res.statusText})`);
      }

      const data = await res.json();
      const klipperState = data?.result?.klippy_state || 'ready';

      // Query temperatures if possible
      let tempInfo = '';
      try {
        const tempRes = await fetch(`${url}/printer/objects/query?extruder&heater_bed`, { headers });
        if (tempRes.ok) {
          const tempData = await tempRes.json();
          const ext = tempData?.result?.status?.extruder?.temperature;
          const bed = tempData?.result?.status?.heater_bed?.temperature;
          if (ext !== undefined && bed !== undefined) {
            tempInfo = ` · Dyse: ${Math.round(ext)} \u00B0C · Seng: ${Math.round(bed)} \u00B0C`;
          }
        }
      } catch (_) {}

      setStatus('success', `Tilkoblet! Klipper: ${klipperState}${tempInfo}`);
    } catch (err) {
      console.warn('Moonraker connection error:', err);
      setStatus('error', 'Kunne ikke koble til printeren.');
      showNotice(`
        <strong>Tilkobling feilet:</strong> ${err.message || 'Nettverksfeil'}.<br />
        Dersom adressen er riktig, kan nettleseren v&aelig;re blokkert av CORS. S&oslash;rg for at <code>cors_domains: *</code> st&aring;r i <code>moonraker.conf</code>, eller benytt curl-kommandoen nedenfor.
      `);
    }
  }

  async function handleUpload() {
    const rawUrl = modalEl.querySelector('#klipperPrinterUrl').value;
    const url = normalizeUrl(rawUrl);
    const apiKey = modalEl.querySelector('#klipperApiKey').value.trim();
    const autoPrint = modalEl.querySelector('#klipperAutoPrintCheck').checked;
    const fileName = getModelName();

    if (!url) {
      setStatus('error', 'Vennligst oppgi printer-adresse f\u00f8rst.');
      return;
    }

    localStorage.setItem(STORAGE_KEYS.URL, url);
    setStatus('loading', 'Henter G-kode fra Riss...');
    showNotice(null);

    let gcodeBlob = null;
    try {
      gcodeBlob = await captureRissGcode();
    } catch (err) {
      setStatus('error', err.message || 'Kunne ikke hente G-kode fra Riss.');
      return;
    }

    setStatus('loading', `Laster opp ${fileName} (${Math.round(gcodeBlob.size / 1024)} KB)...`);

    const formData = new FormData();
    formData.append('file', gcodeBlob, fileName);
    if (autoPrint) {
      formData.append('print', 'true');
    }

    const headers = {};
    if (apiKey) headers['X-Api-Key'] = apiKey;

    try {
      const res = await fetch(`${url}/server/files/upload`, {
        method: 'POST',
        headers,
        body: formData
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Opplasting feilet (${res.status}): ${text || res.statusText}`);
      }

      setStatus('success', `Utskrift ${fileName} overf\u00f8rt til Klipper! ${autoPrint ? '\u25B6 Starter utskrift...' : ''}`);
    } catch (err) {
      console.warn('Upload to Moonraker error:', err);
      setStatus('error', 'Opplasting feilet.');
      showNotice(`
        <strong>Kunne ikke laste opp filen:</strong> ${err.message}.<br />
        Hvis dette skyldes CORS i nettleseren, kan du laste ned G-kode-filen og dra den rett inn i Mainsail/Fluidd, eller kj&oslash;re curl-kommandoen i terminalen.
      `);
    }
  }

  function handleCopyCurl() {
    const rawUrl = modalEl.querySelector('#klipperPrinterUrl').value;
    const url = normalizeUrl(rawUrl) || 'http://192.168.1.120';
    const fileName = getModelName();
    const autoPrint = modalEl.querySelector('#klipperAutoPrintCheck').checked;

    const curlCmd = `curl -F "file=@${fileName}" -F "print=${autoPrint}" ${url}/server/files/upload`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(curlCmd).then(() => {
        setStatus('idle', 'Curl-kommando kopiert til utklippstavlen!');
      }).catch(() => {
        showNotice(`<strong>Curl-kommando:</strong><br /><input type="text" readonly value="${curlCmd.replace(/"/g, '&quot;')}" style="width:100%;margin-top:4px;padding:6px;background:#0e0c0a;border:1px solid #383229;color:#e2a04a;border-radius:4px;font-size:11px;" onclick="this.select()" />`);
      });
    } else {
      showNotice(`<strong>Curl-kommando:</strong><br /><input type="text" readonly value="${curlCmd.replace(/"/g, '&quot;')}" style="width:100%;margin-top:4px;padding:6px;background:#0e0c0a;border:1px solid #383229;color:#e2a04a;border-radius:4px;font-size:11px;" onclick="this.select()" />`);
    }
  }

  // Inject buttons into UI
  function injectButtons() {
    // 1. Top nav bar button
    const navRight = document.querySelector('nav[aria-label="Nettstednavigasjon"] div:last-child');
    if (navRight && !document.querySelector('#klipperNavBtn')) {
      const navBtn = document.createElement('button');
      navBtn.id = 'klipperNavBtn';
      navBtn.type = 'button';
      navBtn.style.cssText = `
        color: #e2a04a; background: #221b12; border: 1px solid #4a3822;
        padding: 4px 10px; border-radius: 6px; font-size: 12px; font-family: inherit;
        font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 5px;
        transition: background 0.15s;
      `;
      navBtn.innerHTML = `<span>📡</span> Send til Klipper (WiFi)`;
      navBtn.addEventListener('click', openModal);
      navRight.prepend(navBtn);
    }

    // 2. Main header bar next to export buttons
    const headerBtns = document.querySelector('header .mx-auto');
    if (headerBtns && !document.querySelector('#klipperHeaderBtn')) {
      const klipperHeaderBtn = document.createElement('button');
      klipperHeaderBtn.id = 'klipperHeaderBtn';
      klipperHeaderBtn.type = 'button';
      klipperHeaderBtn.className = 'min-h-11 rounded-lg border border-line px-3 text-sm';
      klipperHeaderBtn.style.cssText = `
        display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
        background: #1c1915; border-color: #3d352a; color: #ede6d8;
      `;
      klipperHeaderBtn.innerHTML = `<span style="color:#e2a04a;">📡</span> Klipper WiFi`;
      klipperHeaderBtn.title = 'Send generert g-kode trådløst til Creality Ender-3 V3 KE over WiFi';
      klipperHeaderBtn.addEventListener('click', openModal);
      headerBtns.appendChild(klipperHeaderBtn);
    }
  }

  // Periodic check until React renders header
  const checkTimer = setInterval(() => {
    injectButtons();
    if (document.querySelector('#klipperHeaderBtn')) {
      clearInterval(checkTimer);
    }
  }, 300);

  setTimeout(() => clearInterval(checkTimer), 8000);

  // Expose for debugging
  window.RissKlipper = {
    open: openModal,
    close: closeModal,
    test: handleTestConnection,
    captureGcode: captureRissGcode
  };
})();
