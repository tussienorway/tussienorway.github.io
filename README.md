# Tussie Norway — Hovedportal & GitHub Pages Showcase

Offisiell portal for **Tussie Norway** på **[https://tussienorway.github.io/](https://tussienorway.github.io/)**. 

Dette repositoriet huser den offentlige nettportalen for autonome AI-agenter, multi-agent-svermer, Wheel of Time-utviklerverktøy, 3D-simulator og utvalgte B2B-flaggskip.

---

## ⚡ Nøkkelfunksjoner på Nettsiden

- **Bento Grid Arkitektur:** Moderne, responsiv asymmetrisk layout som fremhever kjerneflaggskip (AGY-Swarm v2.0, Cuendillar, Rhuidean, Balefire, Hurin).
- **Sanntids Klient-side Søk:** Søk umiddelbart på tvers av prosjektnavn, beskrivelser, tags og Wheel of Time-aliaser.
- **Kategorifiltrering:** Filter-chips for *Alle*, *Agenter & Svermer*, *Wheel of Time*, *B2B & Kunder* og *Open Source*.
- **Wheel of Time Terminal Vault:** Interaktiv terminal-seksjon med ferdige bash-kommandoer og ett-klikks kopiering til utklippstavlen.
- **Zero External Dependencies:** 100% statisk HTML/CSS/JS uten tunge rammeverk — lynrask innlasting og 100/100 Lighthouse-ytelse.

---

## 🛠️ Flaggskip i Dette Repositoriet

| Ressurs | Mappe / URL | Beskrivelse |
|---|---|---|
| **AI Lab** | `/ai-lab/` | Vertex AI (Gemini 3.1/3/2.5) + lokal RTX 5060 Ti (`ailab`), 75 kr/dag budsjettvakt, GCP-VM-er og QLoRA→GGUF |
| **Loial Register** | `/register/` | Sentralt kronologisk leveranse- og aliasregister (`loial`) |
| **AGY-Swarm v2.0** | `/agy-swarm/` | Multi-agent sverm med Git worktrees og felles tavle (`ashaman`) |
| **Cuendillar** | `/cuendillar/` | Periodisk skjermbildeopptak (20s) og HTML-tidslinje (`cuendillar`) |
| **Rhuidean** | `/rhuidean/` | 2-lags fotografisk minnesystem for AI-agenter (`rhuidean`) |
| **Balefire** | `/balefire/` | Automatisk sanering og pruning av inaktive agy-skills (`balefire`) |
| **Hurin** | `/code-trust-evaluator/` | Sikkerhetsevaluator for kode og prompts før utførelse (`hurin`) |
| **Blacktower** | `/blacktower/` | SuperGrok OS gateway og agent-kontrollsenter (`blacktower`) |
| **Raken v2.0.0** | `/raken/` | 240 Hz 3D helikopter- og flysimulator med evdev-støtte (`raken`) |
| **Svarflyt.no** | `/svarflyt.no/` | Automatisert kundedialog, AI-triage og responsflyt |
| **Profiltøy 3D** | `/profiltoy/` | 3D-konfigurator og arbitrage-katalog |
| **NAF Arendal** | `/naf-arendal/` | Intelligent verkstedbooking og mekanikerportal med AI |
| **Lindal Modul** | `/lindal-modul/` | Modulhus-konfigurator med TEK17-optimalisering |
| **Agder Bilberging** | `/agder-bilberging/` | Døgnkontinuerlig bergingstriage og posisjonsberegning |
| **Odysseus PR** | `/open-source/odysseus/` | Upstream bidrag for minneintegritet (PR #6955) |

---

## 🚀 Drift & Utvikling

Siden serveres direkte av **GitHub Pages** fra `main`-branchen.

For lokal testing:
```bash
cd /home/tussie/tussienorway.github.io
python3 -m http.server 8080
```
Besøk deretter `http://localhost:8080/`.
