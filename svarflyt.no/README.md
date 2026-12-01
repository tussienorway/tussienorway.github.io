# Svarflyt Produkt-Showroom (`/svarflyt.no/`) — Simulert Prototype

> **Viktig avgrensning og autoritet:**
> Offisiell nettside [https://svarflyt.no/](https://svarflyt.no/) er **eneste autoritet** for informasjon og påstander om Svarflyt.
> Denne mappen (`/svarflyt.no/`, publisert under `https://tussienorway.github.io/svarflyt.no/`) er et frittstående, norskspråklig **simulert interaktivt produkt-showroom** (`Simulert prototype – ikke ekte integrasjon`) som lar besøkende prøve hvordan skreddersydde AI-arbeidsflyter med menneske-i-løkken kan fungere i praksis — helt lokalt i nettleseren uten eksterne nettverkskall eller sporing.

---

## 1. Formål

Målet med dette produkt-showroomet er å gi norske bedrifter en konkret, klikkbar og trygg opplevelse av hva Svarflyt beskriver på [https://svarflyt.no/](https://svarflyt.no/):

- **Navn og slagord:** `SVARFLYT.` — *«Få AI på jobb. Uten å ansette.»*
- **Kjerneprinsipp:** *«BEHOVET FØRST. VERKTØYENE ETTERPÅ.»*
- **Menneske-i-løkken:** *«Før en ekte løsning kan sende noe eller lage oppgaver, avtaler vi hva den får gjøre og hvem som sjekker.»*
- **Offisiell kontakt:** `Jonathan@svarflyt.no` (svarer på e-post; samtale avtales kun hvis kunden selv ønsker å gå videre).

---

## 2. Skille mellom offisiell `https://svarflyt.no/` og dette showroomet

| Egenskap | Offisiell `https://svarflyt.no/` | Dette showroomet (`https://tussienorway.github.io/svarflyt.no/`) |
|---|---|---|
| **Rolle og autoritet** | Offisiell nettside og eneste kilde for Svarflyts faktiske leveranser og vilkår | Uavhengig, simulert teknisk demonstrasjon bygget på offentlig informasjon fra `svarflyt.no` |
| **Forretningsmodell** | Norsk AI-partner som kartlegger tidstyver og bygger tilpassede arbeidsflyter per bedrift | Interaktiv sandkasse med 7 klikkbare frontend-moduler i nettleserminnet |
| **Tjenesteområder** | 1. *Kundesvar*, 2. *Rutinearbeid*, 3. *Bli funnet* (*«Ingen kan love en bestemt plass i søkeresultatene.»*), 4. *Timebestilling*, 5. *Hjelp i gang* | Gjengir de 5 offisielle områdene med kildehenvisning og knytter dem til tydelig merkede prototypesimuleringer |
| **Integrasjoner / API-er** | Skreddersys etter bedriftens faktiske behov og eksisterende verktøy | Viser 6 tekniske arkitektureksempler tydelig merket `Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)` |
| **Kontakt og lagring** | Ekte kontaktskjema / `Jonathan@svarflyt.no`; bruker Google Analytics og Microsoft Clarity på hovedsiden | Ingen eksterne skript, null sporing, null nettverkskall ved sidevisning; kun minnelagring med mindre brukeren eksplisitt skrur på lokal lagring |

---

## 3. Verifiserte kilder og tredjeparts API-/MCP-dokumentasjon

Alle selskapsopplysninger i showroomet bygger på offisiell `svarflyt.no`, og alle 6 arkitektureksempler i integrasjonsmodulen bygger på verifisert offisiell tredjepartsdokumentasjon:

1. **Svarflyt (offisiell hovedside og tjenesteoversikt)**
   - Offisiell nettside: <https://svarflyt.no/>
   - Offisielt sidekart: <https://svarflyt.no/sitemap.xml>
   - Offisiell e-postkontakt: `Jonathan@svarflyt.no`
2. **Model Context Protocol (MCP — JSON-RPC 2.0)**
   - Protokoller og metoder: JSON-RPC 2.0 (`initialize`, `tools/list`, `tools/call`) over lokal `stdio` (linjeseparert UTF-8 `stdin`/`stdout`) og `Streamable HTTP` (`POST`/`GET` med valgfri SSE).
   - Dokumentasjon (Tools): <https://modelcontextprotocol.io/specification/2025-03-26/server/tools>
   - Dokumentasjon (Transports): <https://modelcontextprotocol.io/specification/2025-03-26/basic/transports>
3. **Google Calendar API v3**
   - Autentisering og metoder: OAuth 2.0 Bearer-token (`calendar.readonly`, `calendar.events`), `POST /calendar/v3/freeBusy` (`freeBusy.query`) og `POST /calendar/v3/calendars/{calendarId}/events` (`events.insert`).
   - Dokumentasjon (`freebusy.query`): <https://developers.google.com/calendar/api/v3/reference/freebusy/query>
   - Dokumentasjon (`events.insert`): <https://developers.google.com/calendar/api/v3/reference/events/insert>
4. **Microsoft Graph API v1.0 (Microsoft 365 E-post & Kalender)**
   - Autentisering og endepunkter: Microsoft Identity Platform OAuth 2.0 Bearer-token (`Mail.ReadWrite`, `Calendars.ReadWrite`), `GET /v1.0/me/messages`, `GET /v1.0/me/calendarView?startDateTime=...&endDateTime=...` og `POST /v1.0/me/events`.
   - Dokumentasjon (`calendarView`): <https://learn.microsoft.com/graph/api/calendar-list-calendarview>
   - Dokumentasjon (`messages`): <https://learn.microsoft.com/graph/api/user-list-messages>
   - Dokumentasjon (`events`): <https://learn.microsoft.com/graph/api/user-list-events>
5. **HubSpot CRM API v3**
   - Autentisering og endepunkter: Private App Access Token eller OAuth 2.0 Bearer-token mot `https://api.hubapi.com`, inkludert `POST /crm/v3/objects/contacts/search`, `POST /crm/v3/objects/contacts` og `POST /crm/v3/objects/deals`.
   - Dokumentasjon (Contacts): <https://developers.hubspot.com/docs/reference/api/crm/objects/contacts>
   - Dokumentasjon (Deals): <https://developers.hubspot.com/docs/reference/api/crm/objects/deals>
6. **Tripletex API v2**
   - Autentisering og endepunkter: Token-utveksling via `PUT /v2/token/session/:create` (`consumerToken` + `employeeToken` → `sessionToken`) etterfulgt av HTTP Basic Authentication (`0:<sessionToken>`) mot `GET/POST /v2/customer` og `GET/POST /v2/order`.
   - Utviklerportal: <https://developer.tripletex.no/>
   - OpenAPI-referanse: <https://tripletex.no/v2-docs/>
7. **Twilio Voice & Messaging Webhooks**
   - Protokoll og sikkerhet: Signerte `HTTP POST`-webhooks (`application/x-www-form-urlencoded`), verifisering av `X-Twilio-Signature` (HMAC-SHA1) og XML-svar med TwiML-verbene `<Say>`, `<Gather>` og `<Dial>`.
   - Dokumentasjon (Voice Webhooks): <https://www.twilio.com/docs/voice/webhooks>
   - Dokumentasjon (Webhook-sikkerhet / `X-Twilio-Signature`): <https://www.twilio.com/docs/usage/security>

---

## 4. Modularkitektur og de 7 interaktive demoene

Applikasjonen er bygget som statiske, selvbetjente Vanilla ES-moduler uten byggesteg, slik at den kan serveres direkte fra GitHub Pages under understien `/svarflyt.no/`:

```text
svarflyt.no/
├── index.html                 # Semantisk HTML5 (lang="nb"), streng CSP, WAI-ARIA tablist og dialog
├── README.md                  # Dokumentasjon, kilder, sikkerhet, begrensninger og testkommandoer
├── assets/
│   ├── favicon.svg            # Lokal SVG-favicon i Svarflyt-inspirert skoggrønn/mint-palett
│   └── og-preview.svg         # Lokal Open Graph-forhåndsvisning merket som simulert showroom
├── styles/
│   ├── tokens.css             # Design tokens (mørkt Svarflyt Forest-tema + høykontrast lyst tema)
│   └── showroom.css           # Responsiv layout (320px–1440px), fokusringer og reduced-motion
├── data/
│   └── official-profile.js    # Offisiell profil, 5 tjenesteområder, 6 API/MCP-blueprints og fiktive fixtures
├── scripts/
│   ├── state.js               # Deterministisk createShowroomStore() med samtykkestyrt lagring
│   ├── demos-comms.js         # UI-motor for Telefoni, Chat/kundeservice og E-postoppfølging
│   ├── demos-ops.js           # UI-motor for Kalenderbooking, CRM/leads, Regler og MCP-sandkasse
│   └── app.js                 # WAI-ARIA fanestyring, temavelger, personverndialog og aktivitetslogg
└── tests/
    ├── state.test.mjs         # Enhetstester for tilstandsbutikk, sikkerhet og samtykke (node:test)
    ├── dom-and-a11y.test.mjs  # Statisk kontroll av HTML, CSP, relative stier, eksportkontrakt og A11y
    └── e2e-browser-qa.mjs     # Headless Playwright E2E-verifisering på desktop (1440x900) og mobil (390x844)
```

### De 7 klikkbare modulene i showroomet
1. **Telefon / innkommende henvendelse (`telephony`):** Simulerer innkommende anrop med transkripsjon, intensjonsklassifisering, hastegrad, SMS-kvitteringsutkast og medarbeidergodkjenning som sender saken direkte inn i CRM-tavlen.
2. **Chat / kundeservice (`chat`):** Hurtigspørsmål og fritekst med eksplisitt kildehenvisning (*«Svaret bygger på: ...»*), automatisk eskalering ved prisforhandling eller ønske om person, samt bryter for manuell medarbeider-overtakelse.
3. **Kalenderbooking (`calendar`):** Klikkbare ledige og opptatte tidsluker, validering av navn/e-post, sperre mot dobbeltbooking, valg av påminnelse (24t/2t), kansellering og forhåndsvisning av gyldig `.ics`-kalenderfil.
4. **CRM / leads (`crm`):** Strukturerer friteksthenvendelser til felter, varsler om manglende kontaktinfo og duplikater, og lar brukeren flytte kort mellom stadiene `ny`, `trenger_sjekk`, `klar` og `avtalt`.
5. **E-postoppfølging (`email`):** Genererer norske svar- og påminnelsesutkast i valgt tone med mulighet til å flette inn ledige tider, og **blokkerer** simulert utsending inntil menneskelig kontrollhake er bekreftet.
6. **Automasjonsregler (`automation`):** Skru regler av/på, opprett egne regler (`Når` + `Hvis` → `Handling` + menneskesjekk) og kjør testhendelser med steg-for-steg logg som stopper ved menneskelig kontrollpunkt.
7. **Integrasjoner / API / MCP (`integrations`):** Filterbar katalog over de 6 verifiserte tredjeparts API-/MCP-spesifikasjonene over, kombinert med en interaktiv JSON-RPC 2.0-sandkasse som viser forespørsel, respons, policy-vurdering og simulert responstid.

---

## 5. Personvern og sikkerhet

- **Streng Content Security Policy (CSP):** `default-src 'self'` sikrer at ingen eksterne skript, stiler, fonter eller nettverkskall kjøres ved sidevisning.
- **Null sporing:** Showroomet laster verken Google Analytics, Microsoft Clarity, tredjeparts-fonter eller sporingskapsler.
- **Samtykkebasert lokal lagring (`privacy-by-default`):**
  - Ved oppstart er `consentLocalSave` satt til `false`. Ingenting skrives til `localStorage` under testing så lenge samtykket er av.
  - Kun når brukeren eksplisitt aktiverer avkrysningen `#consent-local-storage` i personverndialogen, lagres prototypesesjonen lokalt under nøkkelen `svarflyt_showroom_prototype_v1`.
  - Dersom samtykket skrus av eller brukeren velger *«Slett lokalt lagrede data»*, fjernes `svarflyt_showroom_prototype_v1` umiddelbart.
- **XSS-herding:** All dynamisk tekst og brukerinput rendres utelukkende med sikre DOM-metoder (`document.createElement`, `textContent`, `setAttribute`) og bevares som rå strenger i tilstandsbutikken uten HTML-tolkning.

---

## 6. Tydelige begrensninger

- **Ingen ekte backend eller utsending:** Showroomet ringer ikke ut, sender verken ekte SMS eller e-post, og lagrer ingenting på en ekstern server.
- **Ingen offisielle Svarflyt-connectorer:** Svarflyt er en rådgivende og byggende AI-partner — ikke en hyllevare-SaaS med ferdige et-klikks-integrasjoner. Alle API- og MCP-kort i showroomet er arkitektureksempler.
- **Fiktive startdata:** Alle bedrifter (`Kystbygg Service AS`, `Nordvik Regnskap AS`, `Sørlandet Tannhelse`, `Vestfjord Elektro AS`), personer, telefonnumre (`+47 40 00 ...`) og meldinger i startdataene er oppdiktede og merket med `(Simulert eksempel)`.

---

## 7. Lokal forhåndsvisning og kjøring av tester

For å teste løsningen lokalt med nøyaktig samme understi som på GitHub Pages (`/svarflyt.no/`), start en enkel lokal HTTP-server fra repo-roten:

```bash
# Start lokal forhåndsvisning fra repo-rot:
python3 -m http.server 8080 --directory /home/tussie/tussienorway.github.io
# Åpne deretter i nettleser:
# http://127.0.0.1:8080/svarflyt.no/
```

Verifiser ES-modulen, enhetstester, DOM/tilgjengelighetstester og full nettleserbasert E2E-sjekk:

```bash
# 1. Verifiser eksportkontrakten i data/official-profile.js:
node --input-type=module -e "import * as m from '/home/tussie/tussienorway.github.io/svarflyt.no/data/official-profile.js'; console.log(Object.keys(m))"

# 2. Kjør enhets- og statiske DOM-/sikkerhetstester med Node.js test-runner:
node --test /home/tussie/tussienorway.github.io/svarflyt.no/tests/*.test.mjs

# 3. Kjør full headless Playwright E2E- og responsivitetstest (desktop + mobil):
node /home/tussie/tussienorway.github.io/svarflyt.no/tests/e2e-browser-qa.mjs
```
