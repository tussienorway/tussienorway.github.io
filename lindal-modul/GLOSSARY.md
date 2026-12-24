# Lindal Modul

Domeneordbok for Lindal Moduls digitale tomte-, arkitektur- og BIM-plattform.

## Spor og roller

**Kundespor**:
Brukerreisen for **Tomteeier** som går fra adresseoppslag til 3D-plassering, regeloverslag og prisintervall uten fagbakgrunn.
_Avoid_: Sluttbruker-modus, forside-modus

**Arkitektspor**:
Brukerreisen for **Arkitekt** og prosjekterende som jobber med **Studio**, **IFC-vask**, **Jev Regelmotor** og verktøykasse.
_Avoid_: Proff-modus, admin-visning

**Tomteeier**:
Privatperson eller utbygger som eier eller vurderer en **Teig** for nybygg eller **Tilbygg**.
_Avoid_: Kunde, bruker, besøkende

**Arkitekt**:
Fagperson hos Lindal Modul eller eksternt kontor som kontrollerer regulering, romprogram og **BIM-modell**.
_Avoid_: Rådgiver, tegner, konsulent

## Tomt og regulering

**Teig**:
Den offisielle eiendomsgrensen hentet fra Kartverkets matrikkel for valgt adresse eller punkt.
_Avoid_: Tomtepolygon, område, parcel

**Frisone**:
Den byggbare sonen inne i en **Teig** etter at lovpålagt avstandskrav til nabogrense (PBL § 29-4) er trukket innover.
_Avoid_: Byggegrense-polygon, buffer, margin

**Rest-BYA**:
Gjenværende tillatt bebygd areal på en **Teig** etter fradrag for eksisterende bebyggelse og påkrevde parkeringsplasser på terreng.
_Avoid_: Ledig areal, gjenværende fotavtrykk

**Tilbygg**:
Utvidelse av et eksisterende bygg på **Teig**, i motsetning til nybygg på ubebygd tomt.
_Avoid_: Påbygging, utbygging (bruk **Påbygg** spesifikt for ny etasje oppå eksisterende fotavtrykk)

## Byggesystem og BIM

**Modul**:
Fabrikkprodusert 3D-romvolum fra Grenstøl med definert bredde, lengde og etasjetilhørighet.
_Avoid_: Kloss, boks, enhet

**Element**:
Prefabrikkert vegg-, dekke- eller takskive levert ferdig kledd eller ukledd.
_Avoid_: Panel, skive

**Prekapp**:
Datastyrt CNC-kappet konstruksjonspakke i trevirke klar for montering på byggeplass.
_Avoid_: Råmateriale, kapp

**BIM-vask**:
Automatisk oppgradering av en rå **IFC-eksport** der uklassifiserte proxyer konverteres til gyldige BIM-klasser med NS 3451-koder, 22-tegns GUID-er og lokalt nullpunkt.
_Avoid_: IFC-rens, konvertering, reparasjon

**3D-tomteviser**:
Interaktiv WebGL-scene der valgt **Modul**-oppsett plasseres oppå ekte terreng innenfor **Teig** og **Frisone** med sanntids sol- og skyggekast.
_Avoid_: 3D-kart, 3D-boks, WebGL-viser

## Deling og leveranse

**Prosjektpakke**:
Samlet eksport til **Arkitekt** bestående av ferdig prosjektsammendrag, **Delbar tomtelenke**, situasjonsrapport og 3D-filer (IFC/glTF).
_Avoid_: Tilbudsforespørsel, mailto-skjema

**Delbar tomtelenke**:
URL som koder inn valgt adresse, **Teig**, **Modul**-oppsett og romprogram slik at en konfigurasjon kan åpnes likt av partner eller **Arkitekt**.
_Avoid_: Lagret lenke, snapshot-URL
