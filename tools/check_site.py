#!/usr/bin/env python3
"""Vakt for tussienorway.github.io. Kjører offline mot arbeidstreet, uten nettverk.

Sjekker det som ikke kan ses med øyet og som ellers råtner stille:

  1. Fødselsnummer: formatbevisst (ddmmyy[-. ]nnnnn), separatorer strippet,
     mod-11-validert. En regex på \\d{11} bommer på «120484-36372».
  2. Hvitelistet tavle: data/*.json skal være en offentlig projeksjon uten
     filstier, oppgavetekst eller tokenspor.
  3. noindex-vern: KnutTuv/ og knut2b/ skal ha noindex, nofollow.
  4. Sosiale kort: og:image + twitter:card + canonical på hver indekserbare side,
     og og:image må være PNG/JPEG (Telegram/Facebook rendrer ikke SVG).
  5. target="_blank" skal ha rel="noopener" eller "noreferrer".

Avslutter med kode 1 bare på feil. Advarsler skrives ut og gir kode 0.
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

PROTECTED = ("KnutTuv/index.html", "knut2b/index.html")
OWN_ORIGIN = "https://tussienorway.github.io/"
IMAGE_MAGIC = (b"\x89PNG\r\n\x1a\n", b"\xff\xd8", b"GIF8")

findings: list[dict] = []


def add(severity: str, kind: str, where: str, detail: str) -> None:
    findings.append({"sev": severity, "kind": kind, "where": where, "detail": detail})


def err(kind: str, where: str, detail: str) -> None:
    add("FEIL", kind, where, detail)


def warn(kind: str, where: str, detail: str) -> None:
    add("ADVARSEL", kind, where, detail)


def fnr_candidates(text: str) -> list[str]:
    """Gyldige norske fødselsnumre, også skrevet med bindestrek eller punktum.

    To kontrollsiffer: det første regnes av de ni første sifrene (vekter
    3,2,7,6,5,4,3,2,7), det andre av de ti første (5,4,3,2,7,6,5,4,3,2).
    """
    out = []
    pattern = r"\b\d{11}\b|\b\d{6}[-. ]\d{5}\b"
    w1 = (3, 7, 6, 1, 8, 9, 4, 5, 2)
    w2 = (5, 4, 3, 2, 7, 6, 5, 4, 3, 2)
    for raw in re.findall(pattern, text):
        d = re.sub(r"[-. ]", "", raw)
        if len(d) != 11 or not d.isdigit():
            continue
        c1 = (11 - sum(w * int(n) for w, n in zip(w1, d))) % 11
        c2 = (11 - sum(w * int(n) for w, n in zip(w2, d))) % 11
        if c1 == 10 or c2 == 10:
            continue
        if str(c1) == d[9] and str(c2) == d[10]:
            out.append(raw)
    return out


def check_html(path: Path) -> None:
    rel = path.relative_to(ROOT).as_posix()
    text = path.read_text(encoding="utf-8", errors="ignore")

    for hit in fnr_candidates(text):
        err("fnr", rel, f"gyldig fødselsnummer i klartekst ({hit[:6]}…)")

    for tag in re.findall(r'<a\b[^>]*target="_blank"[^>]*>', text):
        if "noopener" in tag or "noreferrer" in tag:
            continue
        href = re.search(r'href="([^"]*)"', tag) or re.search(r"href=\"([^\"]*)\"", tag)
        target = href.group(1) if href else ""
        cross_origin = target.startswith("http") and not target.startswith(OWN_ORIGIN)
        # Bare kryssoriginlenker kan lese window.opener; samme origin er kosmetisk.
        add(
            "FEIL" if cross_origin else "ADVARSEL",
            "noopener",
            rel,
            tag[:90],
        )

    if rel in PROTECTED:
        if not re.search(r'name="robots"[^>]*content="[^"]*noindex', text):
            err("personvern", rel, "mangler noindex — siden skal ikke indekseres")
        elif not re.search(r'name="robots"[^>]*content="[^"]*nofollow', text):
            warn("personvern", rel, "noindex uten nofollow")

    if re.search(r'name="robots"[^>]*content="[^"]*noindex', text):
        return

    canonical = re.search(r'rel="canonical" href="([^"]+)"', text)
    if not canonical:
        err("canonical", rel, "mangler canonical")
    elif not canonical.group(1).startswith(OWN_ORIGIN):
        err("canonical", rel, f"peker ut av domenet ({canonical.group(1)})")

    if 'name="twitter:card"' not in text:
        err("og", rel, "mangler twitter:card")

    og = re.search(r'property="og:image" content="([^"]+)"', text)
    if not og:
        err("og", rel, "mangler og:image")
        return
    src = og.group(1)
    if src.lower().endswith(".svg"):
        err("og", rel, "og:image er SVG — rendres ikke av Telegram/Facebook")
        return
    if src.startswith(OWN_ORIGIN):
        image = ROOT / src[len(OWN_ORIGIN):]
        if not image.exists():
            err("og", rel, f"og:image peker på fil som ikke finnes ({src})")
        elif not image.read_bytes()[:8].startswith(IMAGE_MAGIC):
            err("og", rel, f"og:image er ikke PNG/JPEG ({src})")


def check_claims() -> None:
    """Påstander som er trukket tilbake skal ikke kunne snike seg inn igjen.

    Søkes i hele filen, ikke bare synlig tekst: en fjernet påstand som blir
    liggende i data-search, alt, title eller aria-label er «skjult», ikke
    «fjernet» — og søket fortsetter å love noe som ikke stemmer.
    """
    claims_file = ROOT / "tools/claims.json"
    if not claims_file.exists():
        return
    try:
        claims = json.loads(claims_file.read_text(encoding="utf-8")).get("trukket_tilbake", [])
    except json.JSONDecodeError as exc:
        err("claims", "tools/claims.json", f"ugyldig JSON ({exc})")
        return
    if not claims:
        return
    for path in sorted(ROOT.rglob("*.html")):
        if ".git" in path.parts:
            continue
        rel = path.relative_to(ROOT).as_posix()
        low = path.read_text(encoding="utf-8", errors="ignore").lower()
        for claim in claims:
            if claim.lower() in low:
                err("claims", rel, f"trukket påstand er tilbake: {claim!r}")


def check_required() -> None:
    """Forbehold som må stå på en bestemt side for at tallene skal kunne brukes."""
    claims_file = ROOT / "tools/claims.json"
    if not claims_file.exists():
        return
    try:
        rules = json.loads(claims_file.read_text(encoding="utf-8")).get("påkrevd", [])
    except json.JSONDecodeError:
        return
    for rule in rules:
        rel = rule.get("fil", "")
        needle = rule.get("inneholder", "")
        path = ROOT / rel
        if not rel or not needle:
            continue
        if not path.exists():
            err("påkrevd", rel, "filen finnes ikke, men har et påkrevd forbehold")
            continue
        if needle.lower() not in path.read_text(encoding="utf-8", errors="ignore").lower():
            err("påkrevd", rel, f"mangler påkrevd forbehold: {needle!r} — {rule.get('hvorfor', '')}")


def check_data_json() -> None:
    forbidden = re.compile(
        r"(/[A-Za-z0-9_.-]+/){2,}|\.sqlite|ghp_|sk-live|OAuth|cookiesession|"
        r"venter på|holder på med",
        re.IGNORECASE,
    )
    for path in sorted(ROOT.glob("*/data/*.json")) + sorted(ROOT.glob("*/*/data/*.json")):
        rel = path.relative_to(ROOT).as_posix()
        raw = path.read_text(encoding="utf-8")
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as exc:
            err("json", rel, f"ugyldig JSON ({exc})")
            continue
        if path.name == "board-status.json" and not data.get("offentlig_projeksjon"):
            err("json", rel, "mangler offentlig_projeksjon — ikke skrevet av publish_board_status.py")
        for hit in {m.group(0) for m in forbidden.finditer(json.dumps(data, ensure_ascii=False))}:
            err("json", rel, f"mulig internt innhold i offentlig JSON: {hit!r}")


def check_og_uniqueness(html_files: list[Path]) -> None:
    by_hash: dict[str, set[str]] = {}
    for path in html_files:
        text = path.read_text(encoding="utf-8", errors="ignore")
        if re.search(r'name="robots"[^>]*content="[^"]*noindex', text):
            continue
        og = re.search(r'property="og:image" content="([^"]+)"', text)
        if not og or not og.group(1).startswith(OWN_ORIGIN):
            continue
        image = ROOT / og.group(1)[len(OWN_ORIGIN):]
        if not image.exists():
            continue
        digest = hashlib.sha256(image.read_bytes()).hexdigest()
        by_hash.setdefault(digest, set()).add(path.parent.relative_to(ROOT).parts[0] if path.parent != ROOT else ".")
    default_img = ROOT / "assets/og-default.png"
    default_hash = hashlib.sha256(default_img.read_bytes()).hexdigest() if default_img.exists() else ""
    for digest, projects in by_hash.items():
        if digest == default_hash:
            continue
        # Undersider i samme prosjekt skal gjerne dele kort; ulike prosjekter ikke.
        if len(projects) > 1:
            warn("og", ", ".join(sorted(projects)), "samme og-bilde brukes av flere prosjekter")


def report(html_count: int) -> int:
    grouped: dict[tuple[str, str, str], list[str]] = {}
    for f in findings:
        grouped.setdefault((f["sev"], f["kind"], f["where"]), []).append(f["detail"])
    errors = sum(1 for f in findings if f["sev"] == "FEIL")
    warnings = len(findings) - errors
    for (sev, kind, where), details in sorted(grouped.items(), key=lambda kv: (kv[0][0], kv[0][2])):
        suffix = f" ×{len(details)}" if len(details) > 1 else ""
        print(f"{sev:<9} [{kind}] {where}{suffix}: {details[0]}")
    print(f"\nSjekket {html_count} HTML-filer: {errors} feil, {warnings} advarsler.")
    return 1 if errors else 0


def main() -> int:
    # Ekskluder .git og .scratch (arkiv og midlertidige filer)
    html_files = [p for p in sorted(ROOT.rglob("*.html")) if ".git" not in p.parts and ".scratch" not in p.parts]
    if not html_files:
        err("oppsett", ".", "fant ingen HTML-filer — feil arbeidskatalog?")
    for path in html_files:
        check_html(path)
    check_claims()
    check_required()
    check_data_json()
    check_og_uniqueness(html_files)
    return report(len(html_files))


if __name__ == "__main__":
    raise SystemExit(main())
