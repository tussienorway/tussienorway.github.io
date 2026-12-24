# Norske bolig-, modul- og elementarkitekters arbeidsflyt i praksis — og konkrete hjelpemidler for Lindal Modul

**Formål:** Kartlegge hvordan norske arkitekter (spesielt bolig-, småhus- og modul-/elementarkitekter som **Lindal Modul / tidligere Halvorsen Arkitekter** på Grenstøl i Tvedestrand, Agder) faktisk jobber fra første kundehenvendelse til ferdig byggesøknad, fabrikkproduksjon og montasje — og identifisere konkrete, klient-side (100 % statiske) verktøy som kan bygges eller forbedres på `lindal-modul`-plattformen.

**Dato:** Desember 2026  
**Metode:** Verifisert mot primærkilder (DiBK, Kartverket/Geonorge, NVE, NGU, Miljødirektoratet, Riksantikvaren, Standard Norge, Statens vegvesen, Arkitektbedriftene/NAL, Lindal Modul) og eksisterende kildekode i `tussienorway.github.io/lindal-modul`.

---

## Del 1: Hele arbeidsflyten i praksis (6 faser)

Norsk byggebransje strukturerer ofte prosjektgjennomføring etter bransjerammeverket **«Neste Steg»** (Standard Norge / Bygg21, 8 generiske faser) og kvalitetssystemer som **MAKS** (Arkitektbedriftene). For en integrert arkitekt- og produksjonsbedrift som Lindal Modul (der arkitektavdelingen fra Halvorsen Arkitekter sitter under samme tak som modul-, element- og precut-fabrikken på Grenstøl) komprimeres flyten til seks praktiske arbeidsfaser:

### Fase 1: Første kundemøte, befaring & tidligfase (Kartlegging og rammeavklaring)

1. **Eiendomsidentifikasjon og grunnlagsdata:**
   - Arkitekten starter med adresse eller `gnr/bnr` + kommunenummer, og slår opp eiendommen i **Se eiendom** (`seeiendom.kartverket.no`), **Norgeskart** (`norgeskart.no`) og **Norge i bilder** (`norgeibilder.no`).
   - Ved tomtekjøp eller uklare servitutter hentes grunnbok, heftelser og tinglyste erklæringer via **Ambita Infoland** / **eTorg** (`ambita.com`).
2. **Reguleringsplan og kommuneplan:**
   - Arkitekten sjekker gjeldende planstatus, arealformål, byggegrenser og reguleringsbestemmelser på **Arealplaner.no** (Norkart), kommunens eget kartinnsyn (for Tvedestrand/Agder: kommunalt planregister) og via DiBKs nasjonale planløsning **Nasjonale arealplaner / Fellestjenester plan og bygg** (`nap.ft.dibk.no`).
   - Viktige avklaringer: Er tomta regulert til frittliggende småhusbebyggelse, konsentrert småhus eller LNF/spredt bolig? Ligger den i **100-metersbeltet langs sjø** (PBL § 1-8)?
3. **Naturfare, grunnforhold, kulturminner og støy (Føre-var-sjekk før skisse):**
   - **Flom og skred (NVE):** Aktsomhetskart og kartlagte faresoner for flom, snøskred, jord-/flomskred og **kvikkleire** sjekkes mot TEK17 kap. 7 sikkerhetsklasser (for bolig normalt S2 / 1000-års skred, 200-års flom).
   - **Radon og løsmasser (NGU):** Aktsomhetskart for radon (`geo.ngu.no`) og løsmassekart for å vurdere fundamentering (fjell vs. leire/morene) og krav til radonsperre/ventilasjon (TEK17 § 13-5).
   - **Kulturminner (Riksantikvaren):** Askeladden / Kulturminnesøk — sjekk fredete objekter, automatisk fredete kulturminner, sikringssoner og **SEFRAK**-registrerte bygg.
   - **Naturmangfold & støy (Miljødirektoratet / Vegvesenet):** Naturbase (utvalgte naturtyper, verneområder) og strategiske støykart langs riks-/fylkesveg (som E18 gjennom Tvedestrand/Agder).
4. **Befaring på tomta:**
   - Solforhold, utsikt, nabohusenes plassering og innsyn, eksisterende vegetasjon, adkomst for tunge kjøretøy/mobilkran og stigningsforhold kontrolleres fysisk.

> **Kilder Fase 1:**  
> - Kartverket / Geonorge: https://www.geonorge.no/ og https://seeiendom.kartverket.no/  
> - DiBK Nasjonale arealplaner: https://nap.ft.dibk.no/services/wms/reguleringsplaner/?service=WMS&request=GetCapabilities  
> - NVE Kartkatalog / Naturfare: https://kartkatalog.nve.no/  
> - NGU Radonaktsomhet OGC API: https://geo.ngu.no/api/features/radonaktsomhet  
> - Riksantikvaren Askeladden API: https://api.ra.no/LokaliteterEnkeltminnerOgSikringssoner  
> - Miljødirektoratet Naturbase & støy: https://www.miljodirektoratet.no/  
> - Arealplaner.no: https://arealplaner.no/  

---

### Fase 2: Konsept, skisse & situasjonsplan (Volum, areal og teknisk gjennomførbarhet)

1. **Grad av utnytting (TEK17 § 5-2 & Veileder H-2300):**
   - Beregnes etter kommunens valgte beregningsregel: vanligst i småhusområder er **%-BYA** (prosent bebygd areal) eller maks **BYA** i m², samt **%-BRA** eller maks **BRA** i m².
   - **BYA** omfatter bygningens fotavtrykk (utsiden av yttervegg), åpne overbygde arealer (carport, overbygd inngang/terrasse), utkraginger og **påkrevde terrengparkeringsplasser** (sjablong **18 m² per plass** etter Veileder H-2300 / TEK17 § 5-7, dersom planen ikke oppgir annet). Åpne terrasser lavere enn 0,5 m over terreng holdes utenfor BYA.
2. **Arealstandard NS 3940:2023 (gjeldende fra 1. januar 2024):**
   - De gamle begrepene P-ROM og S-ROM **utgikk** i markedsføring/salg fra 2024 og ble erstattet av:
     - **BRA-i** (internt bruksareal innenfor omsluttende yttervegger),
     - **BRA-e** (eksternt bruksareal, f.eks. utvendig bod/frittstående garasje),
     - **BRA-b** (innglasset balkong),
     - **TBA** (terrasse- og balkongareal for åpne terrasser — inngår ikke i BRA).
   - Arkitekter må oppgi både byggesaksteknisk BYA/BRA (H-2300) og salgbare arealer etter NS 3940:2023.
3. **Minste uteoppholdsareal (MUA) og solforhold:**
   - Areal avsatt til lek og opphold som ikke er BYA eller kjøre-/parkeringsareal (ofte krav om f.eks. 150–200 m² for enebolig, eller 50–100 m² per boenhet). Mange kommuner krever sol på uteoppholdsareal kl. 15 ved vårjevndøgn (20. mars).
4. **Avstand og høyder:**
   - **PBL § 29-4:** Avstand til nabogrense minst **halve gesimshøyden**, og aldri under **4,0 meter** (unntak kun ved skriftlig nabosamtykke, mindre frittliggende bygg uten varig opphold under 50 m², eller dispensasjon etter PBL kap. 19). Standard makshøyde i uregulerte strøk er 8,0 m gesims og 9,0 m møne.
   - **TEK17 § 6-2:** Gesims- og mønehøyde måles fra **gjennomsnittlig planert terreng** rundt bygningen (hvis ikke reguleringsplanen sier eksisterende terreng eller fast kotehøyde). Dette er avgjørende i skrånende Agder-terreng!
5. **Dagslys (TEK17 § 13-7) og Støy (T-1442):**
   - **Dagslys:** Dokumentasjon i rom for varig opphold enten via dagslyssimulering (≥ 2,0 % dagslysfaktor) eller DiBKs forenklede metode for boliger (alternativ 1b):
     $$A_g \ge \frac{0{,}07 \cdot A_{BRA}}{LT}$$
     der $A_g$ er glassareal mot det fri minst 0,8 m over gulvet, $LT$ er glassets lystransmisjon (typisk ~0,65–0,72 for 3-lags energiglass, som gir den velkjente tommelfingerregelen på ~10 % glassareal av gulvflaten), og forutsetter horisontskjerming $< 45^\circ$.
   - **Støy (T-1442):** Ved veitrafikk i **gul sone (55–65 dB $L_{den}$)** kreves stille side for soverom/oppholdsrom, minst 50 % stille uteoppholdsareal ($< 55\text{ dB}$) og innendørs støynivå $\le 30\text{ dB } L_{den}$ (NS 8175 klasse C). **Rød sone ($> 65\text{ dB}$)** er som hovedregel uegnet for bolig.

> **Kilder Fase 2:**  
> - DiBK / KDD Veileder H-2300 Grad av utnytting: https://www.dibk.no/ og https://www.regjeringen.no/  
> - Standard Norge NS 3940:2023 (+AC:2024): https://www.standard.no/  
> - DiBK TEK17 § 6-2 (Høyde) og § 13-7 (Lys): https://www.dibk.no/regelverk/byggteknisk-forskrift-tek17/  
> - Regjeringen T-1442 Retningslinje for støy i arealplanlegging: https://www.regjeringen.no/  

---

### Fase 3: Tegning & BIM-prosjektering (Detaljering mot byggesak og fabrikk)

1. **Verktøykjede hos norske arkitekter:**
   - **BIM-forfattere:** **Graphisoft Archicad** (svært utbredt hos norske små/mellomstore arkitektkontor, ofte sammen med **ArchiFrame** for trekonstruksjoner/elementer) og **Autodesk Revit** (ofte med **pyRevit** eller norske **Naviate** fra Symetri). Tidligfase skisseres ofte i **SketchUp Pro + LayOut** eller **Rhino + Grasshopper** (med Ladybug Tools).
   - **Utveksling og kontroll:** **IFC2X3** (fortsatt utbredt i kommunale/eldre mottak) og **IFC4**, kontrollert i **Solibri Office**, **BIMcollab Zoom**, **Catenda Hub** eller **Dalux**, med avvikshåndtering i **BCF** og mengdeuttak til **Holte / ISY Calcus / Focus**.
2. **Klassifisering og kravspesifikasjon:**
   - **NS 3451:2022** Bygningsdelstabellen brukes gjennomgående for kalkyle, mengdelister og BIM-koding (f.eks. 216 såle/fundament, 231 yttervegg, 234 vindu/dør, 241 innervegg, 251 dekke, 261 yttertak).
   - **IDS (Information Delivery Specification)** og **bSDD** fra buildingSMART brukes i økende grad til å verifisere at modellen har påkrevde egenskaper før fabrikk eller anbud.
3. **Spesifikke krav for modul- og elementprosjektering:**
   - **Bjelkelag og modulskjøter:** Overgangen mellom moduler (vegg-mot-vegg og gulv-mot-tak i etasjeskiller) krever nøyaktig detaljering av dobbeltbjelkelag/bærende skillevegger, klemte dampsperre-/vindsperreskjøter, kuldebrobrytere og toleranser ($\pm$ få mm for kranmontasje).
   - **Branncelle og avstand (TEK17 § 11-6 / § 11-8):** Når avstand mellom byggverk (eller til nabobygg) er under 8,0 meter, eller ved tomannsbolig/flermannsbolig, kreves branncellebegrensende konstruksjon **EI 30 / REI 30** (integritet og isolasjon i 30 min) — uten gjennomgående hulrom/spalter i modulskjøten.
   - **Akustikk (TEK17 § 13-6 & NS 8175 Lydklasse C):** Minstekrav for nye boliger; ved delte boenheter/tomannsbolig er separerte modulvegger med elastisk avkobling og brann-/lydtettede skjøter en av de største styrkene til modulbygg dersom det detaljeres riktig.
   - **Energi & klima:** Energiberegning etter **NS 3031** (ofte i **SIMIEN** eller **IDA ICE**). Klimagassregnskap etter **TEK17 § 17-1 / NS 3720** er obligatorisk for boligblokker (flere enn 4 boenheter) og yrkesbygg, mens småhus (enebolig, to- til firemannsbolig, rekkehus inntil 3 etasjer) er unntatt.

> **Kilder Fase 3:**  
> - Standard Norge NS 3451:2022 og NS 8175: https://www.standard.no/  
> - DiBK TEK17 § 11-6, § 13-6 og § 17-1: https://www.dibk.no/regelverk/byggteknisk-forskrift-tek17/  
> - buildingSMART Norge / IDS: https://buildingsmart.no/  

---

### Fase 4: Nabovarsel & Byggesøknad (Digital myndighetsflyt 2025/2026)

1. **Digital infrastruktur (Fellestjenester plan og bygg):**
   - DiBKs tidligere *Fellestjenester BYGG* er utvidet til **Fellestjenester plan og bygg** og koblet mot kommunenes saksbehandlingssystemer (**eByggesak**) og Altinn.
   - Arkitekter bruker profesjonelle søknadsportaler koblet til plattformen: **Byggesøknaden** (Ambita/Norconsult), **eByggesøk** (Norkart), **EG Byggsøk** (EG Holte) eller **MAKS-søk** (Arkitektbedriftene).
2. **eNabovarsel:**
   - Sendes digitalt via Altinn integrert mot Matrikkelen og Kontakt- og reservasjonsregisteret (KRR). Naboer har 14 dagers merknadsfrist; eventuell merknad kommenteres og vedlegges søknaden.
3. **Tre søknadsløyper (PBL & SAK10):**
   - **Unntatt søknadsplikt (SAK10 § 4-1):** Bl.a. frittliggende bygning inntil 50 m² BYA/BRA uten varig opphold (maks 3,0 m gesims / 4,0 m møne, ≥ 1,0 m fra nabogrense), samt mindre tilbygg inntil 15 m² uten varig opphold (≥ 4,0 m fra grense), forutsatt at planen overholdes.
   - **Søknadspliktig uten ansvarsrett (PBL § 20-4 / SAK10 § 3-1):** Tiltakshaver kan søke selv (f.eks. tilbygg inntil 50 m² BYA/BRA, eller frittliggende bygg inntil 70 m² uten beboelse). Krever likevel fagmessige tegninger, situasjonsplan og nabovarsel.
   - **Søknadspliktig med ansvarsrett (PBL § 20-3):** Gjelder alle nye boliger og større tilbygg/påbygg. Her må foretak erklære ansvarsrett: **SØK** (Ansvarlig søker), **PRO** (Ansvarlig prosjekterende — arkitektur, konstruksjon, geoteknikk, brann, VA), **UTF** (Ansvarlig utførende) og ev. **KONT** (uavhengig kontroll, obligatorisk for våtrom og lufttetthet i nye boliger etter SAK10 § 14-2). Lindal Modul Arkitekter kan ta SØK og arkitektur-PRO.
4. **Påkrevd søknadspakke:**
   - Søknad om rammetillatelse eller ett-trinnssøknad (PBL § 21-2 / § 21-4) + Igangsettingstillatelse (IG).
   - **Gjennomføringsplan** (SAK10 § 5-3, blankett 5185) oppdatert og signert av SØK gjennom hele saken.
   - **Erklæring om ansvarsrett** for hvert ansvarlig foretak.
   - Matrikkelopplysninger, målfast situasjonsplan (1:500/1:200), plan-, snitt- og fasadetegninger (1:100), redegjørelse for estetikk/universell utforming/naturfare og ev. dispensasjonssøknad (PBL § 19-2).

> **Kilder Fase 4:**  
> - DiBK Fellestjenester plan og bygg & godkjente søknadsløsninger: https://www.dibk.no/  
> - DiBK SAK10 (§ 4-1, § 5-3, § 14-2): https://www.dibk.no/regelverk/sak/  
> - Byggesøknaden: https://www.byggesoknaden.no/  
> - Arkitektbedriftene MAKS: https://www.arkitektbedriftene.no/  

---

### Fase 5: Fabrikkproduksjon & Transport (Grenstøl, Tvedestrand)

1. **Valg av leveranseform (avhengig av tomt, adkomst og kompleksitet):**
   - **Komplette boligmoduler:** 3D-romvolum produsert innendørs i tørre lokaler på Grenstøl med ferdig isolasjon, vinduer, tekniske føringer, våtrom og kledning/overflater. Gir svært kort byggetid på tomt (1–3 dager montasje), men begrenset av vegtransportmål.
   - **Bygningselementer (ferdig kledd eller ukledd):** Flate vegg-, gulv- og takelementer (opptil 12 m lange) som egner seg når tomtas adkomst, svingradius eller arkitektonisk form (høye rom, komplekse takvinkler) hindrer 3D-moduler.
   - **Precut:** CNC-tilkappede konstruksjonspakker for trange tomter, vanskelig kranadkomst eller spesialtilpassede påbygg/rehabilitering.
2. **Norsk spesialtransport (Statens vegvesen — Forskrift om bruk av kjøretøy kap. 5):**
   - **Inntil 2,55 m bredde:** Normaltransport på offentlig veg — ingen spesialtillatelse.
   - **Over 2,55 m bredde (udelbart gods som husmoduler):** Krever **dispensasjon** fra Statens vegvesen (vegliste / rutegodkjenning); over **2,60 m** utløses krav om gult blinklys og kjøretidsbegrensninger.
   - **Over 3,00 m bredde:** Utløser generelt krav om **følgebil** med skiltet «Bred last» og gult blinklys (§ 5-11 / § 3-4).
   - **Over 3,50 m bredde (ev. 4,0 m avhengig av politidistrikt/vegstandard):** Kan kreve **politieskorte**, særskilt vurdering av tunneler/bruer, fri høyde (inkl. trailerhøyde ~4,2–4,5 m) og trange avkjørsler. Standard boligmoduler dimensjoneres derfor typisk mellom 3,3 m og 4,2 m bredde.

> **Kilder Fase 5:**  
> - Lindal Modul produksjon (Grenstøl, Tvedestrand): https://www.lindalmodul.no/  
> - Statens vegvesen / Forskrift om bruk av kjøretøy kap. 5 (Veglister & spesialtransport): https://www.vegvesen.no/  

---

### Fase 6: Montasje på tomt, ferdigstillelse & FDV (Overlevering)

1. **Kranoppstilling og klimaskjerm:**
   - Mobilkran (typisk 40–100+ tonnmeter avhengig av modulvekt 8–18 tonn og rekkevidde fra kjørbar vei) krever fast grunn, plass til støttelabber og fravær av høyspent/luftspenn.
   - For moduler løftes en hel enebolig på plass og får tett klimaskjerm på **1–3 dager**, etterfulgt av sammenkobling av modulskjøter (tak/fasade/teknikk) og tetthetsprøving (blower-door).
2. **Avslutning og ferdigattest:**
   - Gjennomføring av uavhengig kontroll (våtrom/lufttetthet), innhenting av samsvarserklæringer (PRO/UTF) og kontrollerklæringer i Gjennomføringsplan.
   - Utarbeidelse av **FDV-dokumentasjon** (TEK17 § 4-1 / SAK10 § 8-2) og sluttrapport for byggeavfall (minimal på fabrikkbygg).
   - Søknad om **ferdigattest** (PBL § 21-10) og ferdigmelding til Matrikkelen.

---

## Del 2: Hva `lindal-modul` allerede har — og hvor gapene er

En gjennomgang av kildekoden i `C:\Users\auste\tussienorway.github.io\lindal-modul` viser at plattformen allerede har en imponerende 100 % statisk grunnstruktur (ADR-0001):

| Fil / Modul | Hva som allerede finnes | Viktigste gap mot arkitektens faktiske arbeidsdag |
|---|---|---|
| `js/data.js` | Adressesøk (`adresser/v1/sok`, gnr/bnr + exactMatch), matrikkelteig (`eiendom/v1/punkt/omrader`), DTM1 høydeprofil (`hoydedata/v1/punkt`), Matrikkel bygningspunkt WFS (inkl. SEFRAK/kulturminne-flagg), Overpass bygg/veg | Mangler oppslag mot **NVE** (flom, skred, kvikkleire), **NGU** (radon/løsmasser), **Riksantikvaren** (Askeladden soner), **Miljødirektoratet** (Naturbase, støy) og **DiBK Nasjonale arealplaner** (`nap.ft.dibk.no`). |
| `js/regulation.js` | Evaluering av scenario (`tilbygg` / `nybygg`), 4 profiler, BYA inkl. 18 m² p-plass, PBL § 29-4 avstand, SAK10 § 4-1 / § 20-4 / § 20-3 tekst, enkel MUA-sjekk | Regner kun %-BYA (ikke %-BRA / T-BRA), skiller ikke **BRA-i / BRA-e / BRA-b / TBA** etter NS 3940:2023, beregner ikke høyder etter TEK17 § 6-2 mot faktisk DTM1-terreng rundt bygget, og mangler dagslys-sjekk (TEK17 § 13-7). |
| `js/planner.js` & `index.html` | Leaflet-kart, WMTS topo/flyfoto, 3D-viser, sol/skygge (`js/sun.js`) inkl. sol kl. 15 vårjevndøgn, AI-plasseringsoptimalisering, printbar SVG-situasjonsrapport, enkel transport/veiavstand-advarsel | Situasjonsplanen kan ikke eksporteres som **DXF** eller **GeoJSON** til Archicad/Revit/AutoCAD. Kran- og transportvarsel sjekker bare `w <= 4.2` og `roadDist <= 30`, ikke 2,55/3,0/3,5 m forskriftsgrenser, svingradius eller kranradius vs. modulvekt. Mangler nabovarsel/nabosamtykke-eksport. |
| `js/ifc-engine.js` & `ifc-arkitekt.html` | Ekte ISO-10303-21 IFC2X3 & IFC4-generator + BIM-vask (proxy-reklassifisering, GUID, nullpunkt, `IfcSpace`, NS 3451:2022, glTF 2.0, OBJ, CSV) | Mangler automatisk kontroll av **branncelle-parametre (EI30)**, **lydklasse C**, og eksport av **TEK17 § 13-7 glassareal per IfcSpace**. |
| `studio.html` | Konfigurator for Precut / Element / Modul, romprogram med `IfcSpace`-eksport, konseptsammenligning, lokal lagring | Mangler innebygd **TEK17 dagslys-beregner** per rom (vindusareal vs. gulvareal og balkongutkraging) og NS 3940:2023 BRA-i/BRA-e/TBA-oppsplitting. |
| `jev-arkitekt.html` | Testcaser (Tvedestrand/Oslo/Risør), live Geonorge-adresseoppslag, justerbare reguleringsparametre, deterministisk regelmotor + Jev-simulering | Mangler kobling til live naturfare-/planlag fra Geonorge/DiBK og interaktiv søknadsveiviser med blankettoversikt. |
| `egenskaper.html` | 32 dokumenterte egenskaper i 4 lag + 6 live API-tester i nettleser | Godt oppsatt; bør utvides når nye åpne API-er (NVE/NGU/DiBK NAP) legges til. |
| `hjelpemidler.html` | 75 eksterne verktøy og lenker fordelt på 11 faner (Revit, Archicad, AutoCAD, SketchUp, Rhino, Åpen BIM, IFC, Norsk plan/kart, Kalkyle, Energi, AI/MCP) | **Viktige mangler:** 1) Ingen byggesøknadsverktøy (**Byggesøknaden**, **eByggesøk**, **EG Byggsøk**, **MAKS-søk**). 2) Mangler **NVE Atlas/Temakart**, **NGU Radon**, **Riksantikvaren Kulturminnesøk/Askeladden**, **DiBK Nasjonale arealplaner**, **Statens vegvesen Vegkart/Støykart**. 3) Mangler klimagass-/akustikkverktøy (**Reduzer**, **One Click LCA**, **NS 8175**). 4) Oppføringen for NS 3940 nevner ikke 2023-revisjonen (`BRA-i/e/b`, `TBA`). 5) Alt på `hjelpemidler.html` er rene lenker — ingen innebygde mini-verktøy. |

---

## Del 3: Topp 8 konkrete, funksjonelle hjelpemidler å bygge/forbedre (100 % statisk, åpne norske API-er)

Felles krav: Alt kjører **100 % klient-side i nettleser** uten backend, cookies eller innlogging, og gir Lindal Moduls arkitekter (og deres kunder) målbare tidsbesparelser hver uke.

### 1. Live Naturfare-, Støy-, Kulturminne- & Planlag-inspektør
- **Hva det gjør:** Når en adresse eller tomt lastes inn (i Tomteplanlegger og Jev), legges valgbare kartlag og en automatisk «Faresone- & hensynsjekk» rett i tomtepanelet — i dag må arkitekten åpne 5–6 ulike portaler manuelt for hvert kundemøte.
- **Åpne API-er (uten nøkkel, direkte i nettleser):**
  - **DiBK Reguleringsplaner (WMS):** `https://nap.ft.dibk.no/services/wms/reguleringsplaner/?service=WMS&request=GetCapabilities` (viser faktisk reguleringsplan over kartet i Leaflet!).
  - **NVE Kvikkleire & Flom/Skred (ArcGIS REST / WMS):** `https://kart.nve.no/enterprise/rest/services/KvikkleireskredAktsomhet/FeatureServer`, `.../SkredKvikkleire2/...`, `.../Flomsoner2/MapServer`, `.../Flomaktsomhet/MapServer`, `.../Skredfaresoner3/MapServer/FeatureServer` (punkt-/polygonspørring i GeoJSON/JSON gir direkte treff/ikke-treff for tomta!).
  - **NGU Radonaktsomhet (OGC API - Features):** `https://geo.ngu.no/api/features/radonaktsomhet` (returnerer GeoJSON med aktsomhetsgrad: moderat/lav vs. høy/særlig høy).
  - **Riksantikvaren Kulturminner (OGC API / WMS):** `https://api.ra.no/LokaliteterEnkeltminnerOgSikringssoner` og `https://kart.ra.no/wms/kulturmiljoer`.
  - **Miljødirektoratet Støy & Naturvern (REST / WMS):** `https://kart3.miljodirektoratet.no/arcgis/rest/services/stoy/stoykart_strategisk_veg/MapServer` og `https://kart3.miljodirektoratet.no/arcgis/services/vern/MapServer/WMSServer`.
- **Merk for klientimplementasjon:** Sjekk CORS-headere på hvert enkelt REST-endepunkt ved integrasjon; for WMS-lag i Leaflet (`L.tileLayer.wms`) kreves ikke CORS så lenge kartbilder bare tegnes i kartet (kun ved piksel-/FeatureInfo-lesing).

### 2. Komplett Utnyttings- & Areal-kalkulator (H-2300 + NS 3940:2023)
- **Hva det gjør:** Oppgraderer `js/regulation.js` og `jev-arkitekt.html` fra ren `%-BYA` til å støtte alle norske plankrav: `%-BYA`, `BYA`, `%-BRA`, `BRA` og `MUA`. Skiller automatisk mellom **BRA-i**, **BRA-e**, **BRA-b** og **TBA** etter NS 3940:2023, og regner med overbygd inngangsparti, carport, utvendig bod og 18 m² per terrengparkeringsplass.
- **Arkitektverdi:** Gir arkitekten et eksakt, etterprøvbart arealregnskap å lime rett inn i følgebrevet til byggesøknaden og i salgsprospektet.

### 3. TEK17 § 6-2 Høydekalkulator mot ekte DTM1-terreng
- **Hva det gjør:** Bruker Kartverkets `hoydedata/v1/punkt` til å hente koter i 8–12 punkter rundt fotavtrykket til den plasserte bygningen, beregner **gjennomsnittlig eksisterende terreng** og foreslått **gjennomsnittlig planert terreng**, og viser faktisk **gesims- og mønehøyde** per fasade + anbefalt grunnmurshøyde / sokkelbehov.
- **Arkitektverdi:** Eliminerer gjetting i skrått terreng (Agder-tomter) og fanger opp høydeoverskridelser før fasadetegningene sendes til byggesak.

### 4. TEK17 § 13-7 Dagslys- & Vindusarealkalkulator (koblet til Studio & IFC)
- **Hva det gjør:** Innebygd sjekker i `studio.html` (og tilgjengelig fra `hjelpemidler.html`) som tar hvert oppholdsrom (stue, kjøkken, soverom) og beregner minstekrav til glassareal med DiBKs formel $A_g \ge 0{,}07 \cdot A_{BRA} / LT$. Tar hensyn til glassets lystransmisjon ($LT$), balkongutkraging over vinduet (tilleggsareal i $A_{BRA}$), brystningshøyde ($\ge 0{,}8\text{ m}$), og estimerer skjermingsvinkel mot nærmeste nabobygg (fra Overpass/Matrikkel) for å varsle om $< 45^\circ$-kravet brytes.
- **Arkitektverdi:** Sørger for at vindusmønsteret i modulfasadene tilfredsstiller TEK17 før produksjonstegningene låses.

### 5. Modultransport- & Kranoppstillings-simulator (Grenstøl → Byggeplass)
- **Hva det gjør:** Utvider logikken i `planner.js` til et ekte produksjons- og logistikkverktøy:
  - Klassifiserer transportkravet automatisk etter **Forskrift om bruk av kjøretøy**: ≤ 2,55 m (normal), 2,56–3,00 m (dispensasjon + ev. blinklys > 2,60 m), 3,01–3,50 m (**dispensasjon + følgebil**), > 3,50 m (**vurdering av politieskorte / vegstandard**).
  - Beregner avstand og høydeforskjell fra nærmeste kjørbare vei (Overpass-data + DTM1) til senterpunktet for lengstliggende modul, estimerer kranrekkevidde (m) og modulvekt (tonn), og gir konkret anbefaling: **Moduler** vs. **Ferdigkledde elementer** vs. **Precut**.
- **Arkitektverdi:** Hindrer at arkitekten tegner en 4,2 m bred modul på en tomt der bare elementer eller precut lar seg levere uten urimelige krankostnader.

### 6. PBL § 29-4 Nabosamtykke-, Nabovarsel- & Dispensasjonsgenerator
- **Hva det gjør:** Leser valgte gnr/bnr, nabo-teigliste (`Data.neighbours`) og faktisk beregnet minsteavstand til hver nabogrense (`Geo.polyDist`), og genererer ferdig redigerbare norske tekstdokumenter (.txt / print-PDF):
  - Redegjørelse til **eNabovarsel** (tiltak, BYA, høyder, takform, avstander),
  - **Erklæring om nabosamtykke** (PBL § 29-4 tredje ledd bokstav a) med ferdig utfylte gnr/bnr og eksakt avstand i meter til felles grense,
  - Strukturert utkast til **dispensasjonssøknad** (PBL § 19-2: fordeler klart større enn ulemper, hensyn bak bestemmelsen).
- **Arkitektverdi:** Sparer 30–60 minutter ren skriving og manuell gnr/bnr-innhenting i hver småhussak.

### 7. DXF- & GeoJSON-eksport av situasjonsplan (fra Kartverket-teigen)
- **Hva det gjør:** Genererer en ren, standard **ASCII DXF-fil** (pluss GeoJSON) i meter (lokalt origo med UTM-referanse i kommentar/header) med laginndeling for: `TEIG_GRENSE`, `BYGGEGRENSE_4M`, `NABOTEIGER`, `TERRENGKOTER_DTM1`, `EKSISTERENDE_BYGG`, `VEG` og `NYTT_TILTAK`.
- **Arkitektverdi:** Arkitekten slipper å tegne av eller manuelt konvertere Kartverket-data — DXF-en dras rett inn i **Archicad**, **Revit** eller **AutoCAD** som ferdig situasjonsplangrunnlag.

### 8. SAK10 Søknadsveiviser & Oppgradering av `hjelpemidler.html`
- **Hva det gjør:**
  - En interaktiv beslutningstre-veiviser som stiller 5 enkle spørsmål (bruksareal, varig opphold, avstand til grense, innenfor reguleringsplan, strand-/naturfare) og gir eksakt løype (**SAK10 § 4-1 unntatt** / **PBL § 20-4 uten ansvarsrett** / **PBL § 20-3 med ansvarsrett**) med avkrysningsliste for påkrevde vedlegg (Gjennomføringsplan 5185, ansvarsretter, eNabovarsel, brann/lyd/energi-avklaring).
  - Oppdatering av `hjelpemidler.html` med ny fane for **Byggesøknad & SAK10** (Byggesøknaden, eByggesøk, EG Byggsøk, MAKS-søk), supplering av NVE/NGU/Askeladden/DiBK NAP under norsk planverk, NS 3940:2023-oppdatering og klimagassverktøy (Reduzer / One Click LCA) under energi/bærekraft.

---

## Del 4: Prioriteringsmatrise for implementasjon (Salgseffekt vs. Innsats)

| Prioritet | Verktøy | Hvem sparer tid? | Kompleksitet (statisk JS) | Salgsverdi mot Lindal Modul |
|---|---|---|---|---|
| **1** | Live Naturfare-, Støy- & Planlag (NVE/NGU/RA/DiBK) | Arkitekt i Fase 1 (sparer 5–6 portaloppslag per tomt) | Middels (WMS + REST-kall i `js/data.js`) | **Ekstrem** — viser umiddelbar lokal Agder-/Norge-dybde |
| **2** | DXF-eksport av situasjonsplan fra Kartverket | Arkitekt i Fase 2–3 (direkte inn i Archicad/Revit) | Lav–Middels (ren tekstmal for ASCII DXF) | **Svært høy** — daglig arbeidsverktøy |
| **3** | Modultransport & Kran-rekkeviddesimulator | Arkitekt + Produksjon Grenstøl i Fase 2/5 | Lav–Middels (utvider `planner.js` + Vegvesen-grenser) | **Svært høy** — kobler arkitekt direkte til Grenstøl |
| **4** | TEK17 § 6-2 Høyde mot DTM1 & H-2300/NS 3940:2023 | Arkitekt i Fase 2 | Lav–Middels (utvider `regulation.js`) | **Høy** — fjerner feil på skrå tomter |
| **5** | TEK17 § 13-7 Dagslys- & Vinduskalkulator | Arkitekt i Fase 2–3 (`studio.html`) | Lav (deterministisk formel + romtabell) | **Høy** — direkte nytte i prosjektering |
| **6** | PBL § 29-4 Nabosamtykke & Nabovarsel-generator | Arkitekt / SØK i Fase 4 | Lav (malmotor på eksisterende data) | **Høy** — konkret tidsbesparelse hver uke |
| **7** | SAK10 Søknadsveiviser + `hjelpemidler.html`-oppdatering | Arkitekt & Tomteeier i Fase 1/4 | Lav (HTML/JS + nye lenker/beskrivelser) | **Middels–Høy** — øker troverdighet og fullstendighet |

---

## Kildeoversikt (Primærkilder og kodebase)

### Offentlige primærkilder og standarder
1. **Direktoratet for byggkvalitet (DiBK)** — TEK17, SAK10, Gjennomføringsplan (§ 5-3), Fellestjenester plan og bygg, godkjente søknadsløsninger: https://www.dibk.no/ og https://www.dibk.no/regelverk/sak/
2. **DiBK Nasjonale arealplaner (NAP)** — WMS / REST / Atom for reguleringsplaner og kommuneplaner: https://nap.ft.dibk.no/services/wms/reguleringsplaner/?service=WMS&request=GetCapabilities
3. **Kommunal- og distriktsdepartementet / DiBK** — Veileder H-2300 *Grad av utnytting*: https://www.regjeringen.no/ og https://www.dibk.no/
4. **Klima- og miljødepartementet / Miljødirektoratet** — Retningslinje T-1442 *Behandling av støy i arealplanlegging*, Naturbase og strategiske støykart: https://www.regjeringen.no/, https://www.miljodirektoratet.no/, https://kart3.miljodirektoratet.no/arcgis/rest/services/stoy/stoykart_strategisk_veg/MapServer
5. **Kartverket / Geonorge** — Kartkatalogen, Se eiendom, Adressesøk, Matrikkel, Høydedata DTM1: https://www.geonorge.no/, https://seeiendom.kartverket.no/
6. **NVE (Norges vassdrags- og energidirektorat)** — NVE Kartkatalog og Enterprise GIS (Flom, Skred, Kvikkleire): https://kartkatalog.nve.no/, https://kart.nve.no/enterprise/rest/services/KvikkleireskredAktsomhet/FeatureServer
7. **NGU (Norges geologiske undersøkelse)** — Radonaktsomhet OGC API & WMS: https://geo.ngu.no/api/features/radonaktsomhet, https://geo.ngu.no/mapserver/RadonWMS2
8. **Riksantikvaren** — Askeladden kulturminnedata (OGC API & WMS): https://api.ra.no/LokaliteterEnkeltminnerOgSikringssoner, https://kart.ra.no/wms/kulturmiljoer
9. **Standard Norge** — NS 3940:2023 (+AC:2024), NS 3451:2022, NS 8175, NS 3720, «Neste Steg»: https://www.standard.no/
10. **Statens vegvesen** — Forskrift om bruk av kjøretøy kap. 5 (spesialtransport / veglister): https://www.vegvesen.no/
11. **Arkitektbedriftene & NAL** — MAKS kvalitetssystem og arkitektfaglige rammer: https://www.arkitektbedriftene.no/ og https://www.arkitektforbundet.no/
12. **Lindal Modul AS** — Arkitektavdeling (fusjonert med Halvorsen Arkitekter), moduler, bygningselementer og precut på Grenstøl i Tvedestrand: https://www.lindalmodul.no/

### Gjennomgått kodebase (`tussienorway.github.io/lindal-modul`)
- `C:\Users\auste\tussienorway.github.io\lindal-modul\index.html`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\egenskaper.html`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\hjelpemidler.html`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\ifc-arkitekt.html`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\jev-arkitekt.html`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\studio.html`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\js\data.js`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\js\regulation.js`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\js\ifc-engine.js`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\js\planner.js`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\js\geo.js`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\docs\adr\0001-static-client-architecture.md`
- `C:\Users\auste\tussienorway.github.io\lindal-modul\GLOSSARY.md`
