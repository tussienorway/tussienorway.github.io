# Konseptutviklingsplan — Lindal Modul Arkitekter, AI-tomteplanlegger v2

**Dato:** 1. desember 2026 · **Status:** Forslag til prioritert roadmap
**Grunnlag:** Eksisterende løsning i `scratch/lindal/` (4-stegs planlegger: tomt → hus → AI-plassering → sol/regler; modulkonfigurator med IFC/OBJ-eksport; Leaflet-kart med Kartverket/Geonorge-data; 3D-modulviser; AI-assistent med lokal motor/Llama/Gemini; regelsjekk mot PBL § 29-4; enkel tomterapport/utskrift og kontaktskjema).

Planen bygger videre på det som finnes, med mål om å flytte kunden tryggere fra «tomteanalyse» til «signert byggesøknad og avtale med Lindal» — og gjøre analysen til et selgende, delbart verktøy for både privatkunde og arkitekt.

---

## Prioriterte funksjoner (1 = høyest prioritet)

### 1. PDF-rapport med sol/skygge-kart til nabovarsel og byggesak
**Hva:** Profesjonell, merket PDF generert fra analysen: situasjonskart 1:500 med inntegnet modulbygg, tomtegrense og nabogrenseavstander, sol/skygge-kart for vårjevndøgn og sankthans, regelsjekk-tabell (PBL § 29-4, BYA, gesims/mønehøyde), CO2-regnskap og prosjektbeskrivelse (gjenbruk av `AI.describe()`). Egen variant for nabovarsel med naboadresser autohentet.
**Kundeverdi:** Kunden får et arkivklart dokument kommunen og naboer forstår — og Lindal får sitt navn og sin analyse inn i byggesaken fra dag én. Kortere vei fra «leken med verktøyet» til «bestiller arkitekt».
**Vanskelighetsgrad:** Middels (jsPDF/PDF-lib i frontend, eller server-side mal; kartflybilder må komponeres inn).
**Data/kilder:** Eksisterende Planner-data; Kartverket Eiendom/adresse for naboliste (Kartverket API «Matrikkel», kommunens nabovarselskrav); Situasjonskart-tjenesten (Geonorge WMS, evt. Norkart).

### 2. Delbar visningslink (les-only prosjektlink)
**Hva:** Analysestatus serialiseres til en komprimert URL/token (huskonfigurasjon, plassering, rotasjon, dato/solvalg) som kunden kan dele med partner, nabo eller bank — og som automatisk forhåndsutfyller arkitektens arbeidsgrunnlag.
**Kundeverdi:** Boligprosjekter er en husholdningsbeslutning; deling dobler engasjementet og gir Lindal en gratis, personlig salgskanal inn i hver delte lenke. Arkitekten mottar «Send til arkitekt»-forespørsler med full kontekst.
**Vanskelighetsgrad:** Lav–middels (URL-encoding + evt. liten backend for lagring og statistikk).
**Data/kilder:** Kun egne data; ingen eksterne kilder. Evt. Firebase/Supabase for persistent deling.

### 3. Nabobygg-«stillas»-visualisering og skygge fra omgivelsene
**Hva:** Hent eksisterende byggfootprint+høyde (bygningspunkt/FKB-bygning) for nabotomter, tegn dem som simple volumer («stillas»-boks) i kart og 3D-viser, og la sol/skygge-simuleringen inkludere nabobyggenes skyggekast — ikke bare eget hus.
**Kundeverdi:** «Får vi sol i det hele tatt bak naboens tv-tun?» er kundens vanligste reelle bekymring. Troverdig skyggestudie er forskjellen mellom et leketøy og et profesjonelt verktøy, og hindrer kostbare feilplasseringer.
**Vanskelighetsgrad:** Høy (høydedata per bygg er ufullstendig i offentlige kilder; må kombinere bygningspolygon, takform (FKB) og terreng (DOM/DTM), samt utvidet raycasting i sun.js).
**Data/kilder:** Kartverket FKB Bygning (bygningspolygoner, antall etasjer, takform) via Geonorge-API; Kartverket Høydedata (DOM/DTM 0,25 m); Norkart eiendoms-API.

### 4. Vegetasjonshøyde og værdata i solanalysen (laserdata)
**Hva:** Bruk laserpunktsky/laskeklassifisering til å estimere trær (høyde og posisjon) og inkludere lauv/trær i skyggeberegningen, med årstidsmodell (barskog vs. løvskott vinter). Suppler med lokal værstatistikk (normal solskinnstid, skydekke) for realistisk «faktiske soltimer»-estimat.
**Kundeverdi:** Skjerming fra vegetasjon er ofte mer avgjørende enn bygningsskygge på sørlands- og skogstomter. Mest nøyaktige grunnlag for plassering av terrasse og vindusinndeling.
**Vanskelighetsgrad:** Høy (punktsky-behandling er tungt i frontend; krever server-side bearbeiding/caching).
**Data/kilder:** Kartverket punktsky (laser) via Geonorge; MET/Frost API for solskinn og skydekke (normaler); Kartverket N50/AR5 vegetasjon.

### 5. Prisestimat-modul med linjepost-kalkyle
**Hva:** Utvid AI-assistentens enkle anslag (i dag 28–40 000 kr/m² som fritekst) til en interaktiv kalkyle: modulkonfigurasjon + leveransenivå + tomtens terrengfall, veiavstand og grunnforhold gir prissetimat per linjepost (fabrikk, transport/mobilkran, grunnarbeid, ferdigstillelse) med usikkerhetsbånd.
**Kundeverdi:** Pris er det første kunden lurer på; et transparent anslag bygger tillit og kvalifiserer Leads som er realistiske på budsjett — og visualiserer hvorfor elementleveranse vs. komplette moduler lønner seg på akkurat deres tomt.
**Vanskelighetsgrad:** Middels (prislogikk må vedlikeholdes av Lindal, ikke hardkodes; bør ligge i data.js/JSON med versjonering).
**Data/kilder:** Egne kalkyledata fra Lindal-produksjon; terrenghøydedata (Kartverket) for grunnarbeidsanslag; evt. kommunale gebyrsatser for tilkobling.

### 6. Brukeropplasting av eget grunnriss/romprogram (Studio-integrasjon)
**Hva:** La kunden laste opp eget grunnriss (PDF/PNG/SVG) eller ROM-program-tall og se det matchet mot Lindals modulraster (3,9 m bredde, modullengder 6–14 m). Studio-siden får en «matcher» som foreslår nærmeste modulkonfigurasjon og viser differanse i m² og areal-effektivitet.
**Kundeverdi:** Mange kommer med en arkitekttegnet drøm eller et eksisterende romprogram; i dag faller de utenfor verktøyet. Matcher gjør planleggeren relevant for ombyggings- og tilbyggskunder og gir Studio-siden en konkret bro.
**Vanskelighetsgrad:** Middels (SVG-vektorisering/PDF-parse er upresist; en enkel skala+raster-guide er mer robust v1).
**Data/kilder:** Egne moduldimensjoner; ingen ekstern. PDF-parse evt. via pdf.js.

### 7. Integrasjon mot byggesøknadsprosessen (Byggesak/DiBK)
**Hva:** Veiviser mot søknadsplikt (SAK10 § 4-1 eksisterer i dag som kun tekst i AI-svaret): stegvis «Må jeg søke?»-flow med konklusjon, automatisk generert nabovarselsbrev (PDF, punkt 1), sjekkliste for ansvarlig søker og lenke/forberedelse mot kommunens byggesaksløsning (eByggesak/Altinn).
**Kundeverdi:** Flytter kunden fra analyse til faktisk søknadsstart med Lindal som ansvarlig søker — korteste tenkelige salgsreise, og Linden posisjonerer seg som «den enkle veien til ny bolig».
**Vanskelighetsgrad:** Høy (fagsvar, kommunale variasjoner i arealplan, ansvar/ansvarsrett-logikk; start med nabovarsel-brev og statisk veiviser).
**Data/kilder:** DiBK veiledninger/SAK10; kommunale arealplaner (NettAreplan/Kartverket) for bestemmelsesoppslag; kommunens byggesaksløsning (eByggesak) for evt. dypt lenking.

### 8. 360°-tur / forankret realistisk visualisering fra tomta
**Hva:** Fra 3D-modulviseren (viewer3d.js): generer et 360°-panorama fra valgt ståpunkt (evt. «stå på terrassen»-perspektiv) med huset, nabobygg-stillas (punkt 3) og solforhold for valgt klokkeslett. Kan eksporteres som delbar tur/MP4.
**Kundeverdi:** «Slik ser det ut fra terrassen din en ettermiddag i mai» er det mest emosjonelt overbevisende øyeblikket i hele kundereisen — og skiller Lindal fra alle vanlige tomte-verktøy.
**Vanskelighetsgrad:** Middels–høy (three.js allerede i bruk for modulviser; photorealisme er ikke målet — stilisert arkitektvisualisering holder).
**Data/kilder:** Egen 3D-modell; terreng (Kartverket DTM); evt. flyfoto fra Kartverket/Norge i bilder som bakgrunn.

### 9. Reguleringsplan-oppslag (arealplanbestemmelser)
**Hva:** Automatisk hente kommuneplanens arealdel og reguleringsplan for eiendommen (formål, BYA-grense, byggegrenser, høydebegrensninger, Hensynssoner) og bruke dem som reelle rammer i stedet for dagens standard 30 % BYA-input.
**Kundeverdi:** Kunden slipper å tolke reguleringsplanen selv, og analyseres troverdighet øker dramatisk (i dag risikerer verktøyet å gi uriktige rammer der planen avviker fra PBL-fallback).
**Vanskelighetsgrad:** Middels–høy (planbestemmelser er delvis ustrukturert tekst; krever oppslag + manuell/AI-tolkning per kommune).
**Data/kilder:** Kartverket NettAreplan/arealplan-API (nasjonal delefunksjon, mangel på fullstendig dekning må håndteres); kommunale planbestemmelser som PDF.

### 10. Kran- og transportloggikk i AI-plasseringen
**Hva:** Bruk veiavstand (finnes i dag som `vei_avstand_m`) aktivt: mobilkranens rekkevidde og plassbehov, transportrute (modulbredde/lengde vs. veibredde), snuhelhet og midlertidig byggeplass — påvirker anbefalt leveransenivå og plassering.
**Kundeverdi:** Kunden forstår *hvorfor* elementleveranse anbefales på en skogstomt, og Lindal får færre uventede logistikk-kostnader i riggfasen.
**Vanskelighetsgrad:** Middels (NVDB-data for veibredde/begrensninger må tolkes; kranberegning er Lindals fagområde — modellen bygges sammen med deres fagfolk).
**Data/kilder:** Kartverket NVDB (veibredde, vektbegrensninger, svingradius); egen kran-logistikk-kunnskap.

---

## Anbefalt neste sprint (1–2 uker, 2 utviklere)

1. **Delbar visningslink** (punkt 2) — lav innsats, høy spredningseffekt, gjør alle eksisterende analyser til salgsmateriale.
2. **PDF-rapport v1** (punkt 1) — situasjonskart, regelsjekk-tabell, solkart og prosjektbeskrivelse i merket mal; gjenbruker alt som finnes i Planner/AI. Versjon til nabovarsel i sprint 2.
3. **Reguleringsplan-oppslag MVP** (punkt 9) — hent arealplan-formål og BYA-grense der tilgjengelig via Kartverkets API, og vis «Hentet fra arealplan» vs. «Standard PBL-antakelse» i steg 3. Troverdighetsløft på hele verktøyet.

**Begrunnelse for sprinten:** Alle tre punkter bygger direkte på eksisterende datastruktur (`Planner.context()`), krever ingen nye tunge datamodeller, og gir hver for seg en målbar effekt (delinger, rapportnedlastinger, lead-kvalitet) som grunnlag for prioritering i neste sprint.

---

## Funksjonell backlog (ikke sprint-klar, men planlagt)
- Nabobygg-stillas + skygge fra omgivelser (punkt 3) — teknisk forprosjekt: hent FKB-bygningsdata og test volumgenerering.
- Prisestimat-modul (punkt 5) — avklar med Lindal hvilke kalkyle-tall som kan offentliggjøres som intervaller.
- 360°-tur (punkt 8) — spike i three.js for rendering fra terrasseståpunkt.
