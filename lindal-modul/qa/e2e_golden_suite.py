#!/usr/bin/env python3
"""End-to-end golden-answer test suite for Lindal Modul (runs in real headless Chrome via CDP).

Tests real user & architect tasks with known expected outcomes against the live
or local site, capturing JS errors, Kartverket lookups, mobile layout, Jev
regulation logic, and IFC cleanup/export.

Usage:
    python3 qa/e2e_golden_suite.py
    python3 qa/e2e_golden_suite.py --base-url http://127.0.0.1:8080
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request


class CDPClient:
    """Minimal stdlib RFC6455 WebSocket client for Chrome DevTools Protocol."""

    def __init__(self, ws_url: str) -> None:
        assert ws_url.startswith("ws://")
        rest = ws_url[5:]
        host_port, path = rest.split("/", 1)
        host, port_s = host_port.split(":")
        self.sock = socket.create_connection((host, int(port_s)), timeout=20)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET /{path} HTTP/1.1\r\n"
            f"Host: {host_port}\r\n"
            f"Upgrade: websocket\r\n"
            f"Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            f"Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.sock.recv(4096)
        assert b"101 " in buf.splitlines()[0], f"WebSocket handshake failed: {buf[:200]!r}"
        self._extra = buf.split(b"\r\n\r\n", 1)[1]
        self._next_id = 0

    def _recv_exact(self, n: int) -> bytes:
        out = bytearray()
        if self._extra:
            take = min(n, len(self._extra))
            out.extend(self._extra[:take])
            self._extra = self._extra[take:]
        while len(out) < n:
            chunk = self.sock.recv(n - len(out))
            if not chunk:
                raise EOFError("WebSocket closed")
            out.extend(chunk)
        return bytes(out)

    def _send_frame(self, text: str) -> None:
        payload = text.encode("utf-8")
        mask = os.urandom(4)
        header = bytearray([0x81])
        length = len(payload)
        if length < 126:
            header.append(0x80 | length)
        elif length < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", length))
        header.extend(mask)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(bytes(header) + masked)

    def _recv_frame(self) -> str:
        while True:
            b1, b2 = self._recv_exact(2)
            opcode = b1 & 0x0F
            length = b2 & 0x7F
            if length == 126:
                length = struct.unpack("!H", self._recv_exact(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", self._recv_exact(8))[0]
            if b2 & 0x80:
                mask = self._recv_exact(4)
                raw = self._recv_exact(length)
                data = bytes(b ^ mask[i % 4] for i, b in enumerate(raw))
            else:
                data = self._recv_exact(length)
            if opcode == 0x8:
                raise EOFError("WebSocket close frame")
            if opcode == 0x9:
                continue
            return data.decode("utf-8", errors="replace")

    def call(self, method: str, **params) -> dict:
        self._next_id += 1
        cid = self._next_id
        self._send_frame(json.dumps({"id": cid, "method": method, "params": params}))
        while True:
            msg = json.loads(self._recv_frame())
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(f"CDP {method} error: {msg['error']}")
                return msg.get("result", {})

    def js(self, expr: str):
        res = self.call("Runtime.evaluate", expression=expr, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in res:
            raise RuntimeError(f"JS exception: {res['exceptionDetails']}")
        return res.get("result", {}).get("value")

    def goto(self, url: str, wait_s: float = 1.5) -> None:
        self.call("Page.navigate", url=url)
        deadline = time.time() + 15
        while time.time() < deadline:
            ready = self.js("document.readyState")
            if ready == "complete":
                break
            time.sleep(0.2)
        time.sleep(wait_s)
        self.js(
            """(() => {
                window.__e2eErrors = [];
                window.addEventListener('error', e => window.__e2eErrors.push(e.message));
                window.addEventListener('unhandledrejection', e => window.__e2eErrors.push(String(e.reason)));
            })()"""
        )

    def close(self) -> None:
        try:
            self.sock.close()
        except OSError:
            pass


def start_chrome(chrome_bin: str) -> tuple[subprocess.Popen, str, CDPClient]:
    profile = tempfile.mkdtemp(prefix="lindal-e2e-")
    proc = subprocess.Popen(
        [
            chrome_bin,
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--remote-debugging-port=0",
            f"--user-data-dir={profile}",
            "--window-size=1366,900",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )
    ws_url = None
    deadline = time.time() + 15
    port = None
    assert proc.stderr is not None
    while time.time() < deadline:
        line = proc.stderr.readline()
        m = re.search(r"ws://127\.0\.0\.1:(\d+)/devtools/browser/\S+", line)
        if m:
            port = m.group(1)
            break
    if not port:
        proc.kill()
        raise RuntimeError("Could not start headless Chrome with remote debugging")
    pages = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=5).read())
    page_ws = next(p["webSocketDebuggerUrl"] for p in pages if p.get("type") == "page")
    client = CDPClient(page_ws)
    client.call("Page.enable")
    client.call("Runtime.enable")
    return proc, profile, client


def run_suite(base_url: str, chrome_bin: str) -> int:
    base = base_url.rstrip("/")
    proc, profile, cdp = start_chrome(chrome_bin)
    results = []

    def check(name: str, fn) -> None:
        t0 = time.time()
        try:
            detail = fn()
            errs = cdp.js("window.__e2eErrors || []")
            assert not errs, f"JS runtime errors: {errs}"
            dt = time.time() - t0
            print(f"PASS  {name} ({dt:.1f}s) — {detail}")
            results.append((name, True, detail))
        except Exception as exc:
            dt = time.time() - t0
            print(f"FAIL  {name} ({dt:.1f}s) — {exc}")
            results.append((name, False, str(exc)))

    try:
        # Task 1: Main page loads, Kartverket preloads Vennevannsveien 5, no Arne Austena
        def task_1_main_kartverket():
            cdp.goto(f"{base}/", wait_s=3.5)
            txt = cdp.js("document.body.innerText")
            assert "4900" in txt or "Tvedestrand" in txt, "Tvedestrand-adresse ikke lastet"
            assert not re.search(r"\barne\b|austenå|austena", txt, re.I), "Fant uønsket navn på hovedsiden"
            broken = cdp.js(
                "Array.from(document.querySelectorAll('img')).filter(i => i.loading !== 'lazy' && (!i.complete || i.naturalWidth === 0)).length"
            )
            assert broken == 0, f"{broken} ikke-lazy bilder feilet"
            return "Kartverket lastet, 0 uønskede navn, 0 brutte bilder"

        # Task 2: Mobile viewport shows topnav links with zero horizontal overflow
        def task_2_mobile_nav():
            cdp.call("Emulation.setDeviceMetricsOverride", width=390, height=844, deviceScaleFactor=2, mobile=True)
            cdp.goto(f"{base}/", wait_s=1.2)
            info = cdp.js(
                """(() => {
                    const nav = document.querySelector('.mainnav');
                    const jev = Array.from(document.querySelectorAll('.mainnav a')).find(a => a.getAttribute('href') === 'jev-arkitekt.html');
                    const r = jev ? jev.getBoundingClientRect() : null;
                    return {
                        display: nav ? getComputedStyle(nav).display : null,
                        jevWidth: r ? Math.round(r.width) : 0,
                        overflow: document.documentElement.scrollWidth > window.innerWidth + 4
                    };
                })()"""
            )
            cdp.call("Emulation.clearDeviceMetricsOverride")
            assert info["display"] == "flex", f"Forventet .mainnav display=flex på mobil, fikk {info['display']}"
            assert info["jevWidth"] > 40, f"Jev-lenken er usynlig på mobil (width={info['jevWidth']})"
            assert not info["overflow"], "Horisontal overflow på mobil"
            return f"display={info['display']}, Jev-lenke={info['jevWidth']}px, ingen overflow"

        # Task 3: Jev Case 1 (Tilbygg Grimstad) -> known 41 m2 rest-BYA, SAK10 <=15 m2 vs >=16 m2
        def task_3_jev_tilbygg():
            cdp.goto(f"{base}/jev-arkitekt.html", wait_s=1.5)
            txt = cdp.js("document.body.innerText")
            assert re.search(r"41\s*m²", txt), "Forventet 41 m² rest-BYA i Case 1"
            # Set desired area to 14 m2, non-habitable, distance 4.5 m -> unntatt SAK10 § 4-1
            cdp.js(
                """(() => {
                    const hab = document.getElementById('inpHabitable');
                    if (hab && hab.checked) hab.click();
                    const bya = document.getElementById('inpBya');
                    bya.value = '14';
                    bya.dispatchEvent(new Event('input', {bubbles: true}));
                })()"""
            )
            time.sleep(0.3)
            small_res = cdp.js("document.getElementById('panelBContent').innerText")
            assert "unntatt" in small_res.lower() or "sak10" in small_res.lower(), f"14 m² uten beboelse burde gi SAK10/unntatt: {small_res[:160]}"
            # Set desired area to 32 m2 -> søknadspliktig
            cdp.js(
                """(() => {
                    const bya = document.getElementById('inpBya');
                    bya.value = '32';
                    bya.dispatchEvent(new Event('input', {bubbles: true}));
                })()"""
            )
            time.sleep(0.3)
            big_res = cdp.js("document.getElementById('panelBContent').innerText")
            assert "søknadsplikt" in big_res.lower() or "soknad" in big_res.lower(), f"32 m² burde være søknadspliktig: {big_res[:160]}"
            return "41 m² rest-BYA bekreftet; 14 m² unntatt SAK10, 32 m² søknadspliktig"

        # Task 4: Jev Case 2 (Ubebygd skråtomt Arendal) -> 276 m2 BYA, flat roof triggers saltak violation
        def task_4_jev_nybygg():
            cdp.js(
                """(() => {
                    const b = Array.from(document.querySelectorAll('#caseTabs button')).find(x => /CASE 2/i.test(x.innerText));
                    if (b) b.click();
                })()"""
            )
            time.sleep(0.4)
            txt = cdp.js("document.body.innerText")
            assert re.search(r"276\s*m²", txt), "Forventet 276 m² maks BYA i Case 2"
            assert "3.4" in txt or "3,4" in txt, "Forventet 3,4 m terrengfall i Case 2"
            cdp.js(
                """(() => {
                    const r = document.getElementById('inpRoof');
                    r.value = 'flatt';
                    r.dispatchEvent(new Event('change', {bubbles: true}));
                })()"""
            )
            time.sleep(0.3)
            panel_b = cdp.js("document.getElementById('panelBContent').innerText")
            assert "saltak" in panel_b.lower() or "dispensasjon" in panel_b.lower(), "Flatt tak mot saltak-krav ble ikke flagget"
            return "276 m² BYA + 3,4 m terrengfall bekreftet; flatt tak flagget mot saltak-krav"

        # Task 5: Jev Case 3 (Tvedestrand 1979) -> confidence < 0.75 triggers escalation banner
        def task_5_jev_escalation():
            cdp.js(
                """(() => {
                    const b = Array.from(document.querySelectorAll('#caseTabs button')).find(x => /CASE 3/i.test(x.innerText));
                    if (b) b.click();
                })()"""
            )
            time.sleep(0.4)
            esc = cdp.js("document.getElementById('escBanner').innerText")
            brief = cdp.js("document.getElementById('arkitektBrief').value")
            assert "0.58" in esc or "arkitekt" in esc.lower(), f"Eskaleringsbanner mangler for Case 3: {esc}"
            assert "Morten Birkedal" in brief or "Ole Einar Johnsen" in brief, "Arkitekt-brief mangler arkitektnavn"
            return "Lav konfidens (0.58) utløste arkitekt-eskalering og ferdig brief"

        # Task 6: Jev live Kartverket address search
        def task_6_jev_live_kartverket():
            cdp.js(
                """(() => {
                    const inp = document.getElementById('jevAddrInput');
                    inp.value = 'Vennevannsveien 5, Tvedestrand';
                    inp.dispatchEvent(new Event('input', {bubbles: true}));
                })()"""
            )
            time.sleep(2.5)
            clicked = cdp.js(
                """(() => {
                    const item = document.querySelector('#jevAddrSuggestions button, #jevAddrSuggestions div, #jevAddrSuggestions li');
                    if (!item) return false;
                    item.click();
                    return true;
                })()"""
            )
            assert clicked, "Kartverket returnerte ingen adresseforslag for Vennevannsveien 5"
            deadline = time.time() + 12
            status = ""
            while time.time() < deadline:
                status = cdp.js("document.getElementById('jevAddrStatus').innerText")
                if not status.startswith("Henter"):
                    break
                time.sleep(0.5)
            assert "tvedestrand" in status.lower(), f"Forventet Tvedestrand i status, fikk: {status}"
            return f"Live Kartverket-søk bekreftet ({status[:60]})"

        # Task 7: IFC Archicad wash -> 100/100 score, NS 3451, canvas width >= 400 px
        def task_7_ifc_wash():
            cdp.goto(f"{base}/ifc-arkitekt.html", wait_s=1.5)
            rect_w = cdp.js("Math.round(document.getElementById('ifcPreviewCanvas').getBoundingClientRect().width)")
            assert rect_w >= 400, f"3D-canvas er klemt ({rect_w} px)"
            cdp.js(
                """(() => {
                    const b = Array.from(document.querySelectorAll('button')).find(x => x.innerText.includes('Kjør AI IFC-Eksportvask'));
                    if (b) b.click();
                })()"""
            )
            time.sleep(0.8)
            txt = cdp.js("document.body.innerText")
            assert "100/100" in txt, "Forventet 100/100 score etter AI IFC-vask"
            assert "IfcWall" in txt and "NS 3451" in txt, "Forventet IfcWall og NS 3451 etter vask"
            return f"Canvas={rect_w}px, score=100/100, NS 3451 & IfcWall bekreftet"

        # Task 8: IFC Revit + Translator tabs + Exports + Studio smoke
        def task_8_ifc_exports_and_studio():
            ok = cdp.js(
                """(() => {
                    const labels = ['Eksempel B', 'Kjør AI IFC-Eksportvask', 'Revit 2025', 'Vectorworks', 'Last ned aktiv .IFC', 'Last ned NS 3451', 'Eksporter lettvekts 3D', 'Kopier BIM-rapport'];
                    for (const l of labels) {
                        const b = Array.from(document.querySelectorAll('button')).find(x => x.innerText.includes(l));
                        if (!b) return 'Missing: ' + l;
                        b.click();
                    }
                    return 'OK';
                })()"""
            )
            assert ok == "OK", ok
            cdp.goto(f"{base}/studio.html", wait_s=1.5)
            has_studio = cdp.js("Boolean(window.LindalStudio)")
            assert has_studio, "window.LindalStudio mangler på studio.html"
            return "Revit/Vectorworks-faner, IFC/CSV/glTF-eksport og Studio OK"

        for name, fn in [
            ("1. Hovedside + Kartverket + navnesjekk", task_1_main_kartverket),
            ("2. Mobilvisning (390x844) toppmeny", task_2_mobile_nav),
            ("3. Jev Tilbygg (41 m2 rest-BYA, SAK10)", task_3_jev_tilbygg),
            ("4. Jev Nybygg skråtomt (276 m2, saltak)", task_4_jev_nybygg),
            ("5. Jev Eskalering (0.58 -> arkitekt)", task_5_jev_escalation),
            ("6. Jev Live Kartverket-oppslag", task_6_jev_live_kartverket),
            ("7. IFC-vask (Archicad -> 100/100 + canvas)", task_7_ifc_wash),
            ("8. IFC eksport/faner + Studio", task_8_ifc_exports_and_studio),
        ]:
            check(name, fn)
    finally:
        cdp.close()
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()
        shutil.rmtree(profile, ignore_errors=True)

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\nOPPSUMMERING: {passed}/{len(results)} oppgaver bestått")
    return 0 if passed == len(results) else 1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="https://tussienorway.github.io/lindal-modul")
    ap.add_argument("--chrome", default="/usr/bin/google-chrome")
    args = ap.parse_args()
    return run_suite(args.base_url, args.chrome)


if __name__ == "__main__":
    sys.exit(main())
