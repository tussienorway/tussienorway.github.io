#!/usr/bin/env python3
"""Publiser en hvitelistet projeksjon av agent-tavla til den åpne nettsiden.

Bruk:
    python3 tools/publish_board_status.py /sti/til/status.json agy-swarm/data/board-status.json

Regelen er enkel: den offentlige siden får aldri se fritekst fra tavla.
Oppgavetekst, kundenavn, filstier og tokenspor blir liggende internt, mens
agent, status, antall berørte filer, blokkert-flagg og tidspunkt publiseres.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

BLOCKED_VALUES = {"", "none", "ingen", "nei", "-", "n/a", "null", "false"}


def count_files(value) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    if isinstance(value, list):
        return len(value)
    if isinstance(value, str):
        # Interne lister er ofte semikolon-separert fritekst
        parts = [p.strip() for p in value.replace(",", ";").split(";")]
        return len([p for p in parts if p]) or None
    return None


def project(internal: dict) -> dict:
    health = internal.get("board_health") or {}
    coordinator = internal.get("coordinator") or {}
    agents = []
    for a in internal.get("agents") or []:
        if not isinstance(a, dict):
            continue
        blocked = str(a.get("blokkert_av", "")).strip().lower() not in BLOCKED_VALUES
        agents.append(
            {
                "agent": a.get("agent") or "ukjent",
                "status": a.get("status") or "ukjent",
                "sist_oppdatert": a.get("sist_oppdatert"),
                "rorer_filer": count_files(a.get("rorer_filer")),
                "blokkert": blocked,
            }
        )
    return {
        "updated_at": internal.get("updated_at") or internal.get("sist_oppdatert"),
        "offentlig_projeksjon": True,
        "merknad": "Hvitelistet utdrag. Oppgavetekst, kundenavn og filstier publiseres ikke.",
        "board_health": {
            "status": health.get("status", "UKJENT"),
            "ok": bool(health.get("ok", True)),
            # Interne hygienenotater (f.eks. ulagrede filer) hører hjemme internt
            "warnings": [],
        },
        "coordinator": {
            "name": coordinator.get("name", "Hermes"),
            "role": coordinator.get("role", "Koordinator og triage"),
            "model": coordinator.get("model"),
            "pending_inbox_count": int(coordinator.get("pending_inbox_count") or 0),
        },
        "agents": agents,
    }


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(__doc__)
        return 2
    src, dst = Path(argv[1]), Path(argv[2])
    internal = json.loads(src.read_text(encoding="utf-8"))
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(
        json.dumps(project(internal), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Skrev hvitelistet projeksjon: {dst}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
