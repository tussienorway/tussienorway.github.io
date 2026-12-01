/**
 * Offisiell Svarflyt-profil, tydelige simuleringsforbehold, verifiserte
 * tredjeparts API-/MCP-arkitektureksempler og fiktive norske startdata
 * for det interaktive produkt-showroomet på:
 *   https://tussienorway.github.io/svarflyt.no/
 *
 * VIKTIG AUTORITETSPRINSIPP:
 * Offisiell https://svarflyt.no/ er ENESTE autoritet for påstander om Svarflyt.
 * Alle connectorer i INTEGRATION_BLUEPRINTS er simulerte tekniske arkitektureksempler
 * basert på offisiell tredjepartsdokumentasjon — IKKE offisielle Svarflyt-connectorer.
 * Alle demodata i INITIAL_DEMO_FIXTURES er tydelig fiktive "(Simulert eksempel)"-data.
 */

export const OFFICIAL_SVARFLYT_PROFILE = Object.freeze({
  name: "Svarflyt",
  wordmark: "SVARFLYT.",
  domain: "https://svarflyt.no/",
  showroomUrl: "https://tussienorway.github.io/svarflyt.no/",
  contactEmail: "Jonathan@svarflyt.no",
  eyebrow: "BEHOVET FØRST. VERKTØYENE ETTERPÅ.",
  headline: "Få AI på jobb. Uten å ansette.",
  description:
    "Bruk mindre tid på e-post, avtaler og dobbeltarbeid. Svarflyt finner hva AI kan hjelpe med og bygger løsningen for dere.",
  heroSupplementalCopy:
    "Få hjelp med e-post, avtaler og oppgaver dere gjør om og om igjen. Vi finner det som kan spare tid og penger, og bygger løsningen for dere.",
  organizationRole:
    "Norsk AI-partner for bedrifter som kartlegger tidstyver og bygger tilpassede arbeidsflyter — ikke en selvbetjent SaaS-plattform med ferdigsertifiserte standard-connectorer.",
  humanInLoopPrinciple:
    "Før en ekte løsning kan sende noe eller lage oppgaver, avtaler vi hva den får gjøre og hvem som sjekker.",
  seoDisclaimer: "Ingen kan love en bestemt plass i søkeresultatene.",
  contactResponsePromise:
    "Svarer på e-post (Jonathan@svarflyt.no). Samtale avtales kun hvis kunden ønsker å gå videre.",
  verifiedAt: "2026-11-25",
});

export const OFFICIAL_SERVICES = Object.freeze([
  {
    id: "kundesvar",
    tabLabel: "Kundesvar",
    eyebrow: "TJENESTEOMRÅDE 01 · KUNDESVAR",
    title: "Gode svar. Også når du er opptatt.",
    summary:
      "Svarer dere på de samme spørsmålene om og om igjen? Svarflyt bygger oppsett som lager svarforslag fra dokumentene bedriften allerede har godkjent, og sender uavklarte saker til riktig person.",
    bullets: [
      "Lag utkast til svar basert på svar og rutiner dere allerede har godkjent",
      "Avklar hvem som skal svare når kunden spør om pris, rabatt eller spesialavtaler",
      "Send henvendelsen videre med kontekst slik at kunden slipper å forklare alt på nytt",
    ],
    fitAnswer:
      "Ja – vi tilpasser svarene til måten dere skriver på, og avtaler alltid hva som må sjekkes av en medarbeider før sending.",
    sourceUrl: "https://svarflyt.no/#tjenester",
  },
  {
    id: "rutinearbeid",
    tabLabel: "Rutinearbeid",
    eyebrow: "TJENESTEOMRÅDE 02 · RUTINEARBEID",
    title: "Lei av å gjøre samme jobb to ganger?",
    summary:
      "Når kunden allerede har sendt alt på e-post, slipper dere å kopiere navn, behov og detaljer manuelt inn i neste system. Opplysningene klargjøres på riktig sted med varsel når noe må kontrolleres.",
    bullets: [
      "Hent ut navn, bedrift, kontaktinfo og behov fra innkommende henvendelser",
      "Lag forslag til oppgave med tydelig sjekk av ansvarlig og frist før fordeling",
      "Varsle medarbeider ved manglende opplysninger eller mulig duplikat i kundelisten",
    ],
    fitAnswer:
      "Ja – vi ser på programmene dere bruker i dag, om de kan dele opplysningene trygt, og hvem som skal kontrollere at det blir riktig.",
    sourceUrl: "https://svarflyt.no/#tjenester",
  },
  {
    id: "bli-funnet",
    tabLabel: "Bli funnet",
    eyebrow: "TJENESTEOMRÅDE 03 · BLI FUNNET",
    title: "Vis hva dere gjør. Gjør det lett å velge.",
    summary:
      "Ryddig og konkret nettsidetekst gjør det enklere for kunder, søkemotorer og AI-tjenester å forstå hva dere faktisk tilbyr. Ingen kan love en bestemt plass i søkeresultatene.",
    bullets: [
      "Se hva kundene faktisk finner når de leter etter dere",
      "Forklar tilbudet deres med enkle, konkrete ord uten fagsjargong",
      "Svar tydelig på det kundene lurer på før de tar kontakt",
    ],
    fitAnswer:
      "Ja – vi tar utgangspunkt i deres kunder og det de lurer på. Vi kan gjøre nettsiden lettere å forstå, også for søkemotorer og AI. Ingen kan love en bestemt plass i søkeresultatene.",
    sourceUrl: "https://svarflyt.no/#tjenester",
  },
  {
    id: "timebestilling",
    tabLabel: "Timebestilling",
    eyebrow: "TJENESTEOMRÅDE 04 · TIMEBESTILLING",
    title: "Færre meldinger. Enklere avtaler.",
    summary:
      "Slipp lange e-posttråder med «passer tirsdag?» og «hva med torsdag?». La kunden velge blant reelle ledige tider, med ryddige bekreftelser, påminnelser og oppfølging.",
    bullets: [
      "Gjør det enkelt å velge en ledig tid uten dobbeltbooking",
      "Send bekreftelse og påminnelse i forkant av avtalen",
      "Lag utkast til vennlig oppfølging når kunden ikke har svart ennå",
    ],
    fitAnswer:
      "Ja – vi tilpasser hjelpen til måten dere avtaler timer på. Vi ser på kalenderen dere bruker i dag, og sjekker hva som kan gjøres enklere.",
    sourceUrl: "https://svarflyt.no/#tjenester",
  },
  {
    id: "hjelp-i-gang",
    tabLabel: "Hjelp i gang",
    eyebrow: "TJENESTEOMRÅDE 05 · HJELP I GANG",
    title: "Usikker på AI? Vi hjelper dere i gang.",
    summary:
      "Dere trenger verken å kunne AI eller ha valgt et verktøy på forhånd. Svarflyt finner én konkret tidstyv det er verdt å løse først, og gir dere et forslag å ta stilling til før noe bygges.",
    bullets: [
      "Finn oppgaven som stjeler mest tid i hverdagen",
      "Prøv én avgrenset arbeidsflyt før dere går videre",
      "Avtal tydelig hvilke rammer, sjekkpunkter og opplæring dere trenger",
    ],
    fitAnswer:
      "Ja – dere trenger ikke kunne AI eller ha valgt et verktøy. Fortell hva som tar tid, så finner vi et sted å starte. Dere får et forslag å ta stilling til før vi bygger noe.",
    sourceUrl: "https://svarflyt.no/#tjenester",
  },
]);

export const SIMULATION_DISCLAIMERS = Object.freeze({
  badgeShort: "Simulert prototype – ikke ekte integrasjon",
  globalBanner:
    "Simulert prototype – ikke ekte integrasjon. Dette produkt-showroomet på tussienorway.github.io/svarflyt.no/ illustrerer mulige arbeidsflyter basert på offentlig informasjon fra https://svarflyt.no/. Ingen ekte meldinger, bookinger eller API-kall sendes.",
  authorityNote:
    "Offisiell https://svarflyt.no/ er eneste autoritet for informasjon om Svarflyt. Svarflyt er en norsk AI-partner som kartlegger tidstyver og bygger tilpassede løsninger per bedrift (kontakt: Jonathan@svarflyt.no).",
  connectorDisclaimer:
    "Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)",
});

export const INTEGRATION_BLUEPRINTS = Object.freeze([
  {
    id: "mcp-jsonrpc",
    name: "Model Context Protocol (MCP — JSON-RPC 2.0)",
    category: "AI-protokoll & Verktøykall",
    statusLabel: "Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)",
    authMethod:
      "Prosessisolasjon ved lokal stdio-transport; OAuth 2.1 Bearer-token ved ekstern Streamable HTTP-transport",
    docsUrl: "https://modelcontextprotocol.io/specification/2025-03-26/server/tools",
    protocolSummary:
      "Standardisert JSON-RPC 2.0-protokoll (UTF-8) mellom AI-klient og verktøytjener over lokal stdio (linjeseparert stdin/stdout) eller Streamable HTTP (POST/GET med valgfri SSE-strøm).",
    keyEndpoints: [
      "JSON-RPC 2.0 method: initialize",
      "JSON-RPC 2.0 method: tools/list",
      "JSON-RPC 2.0 method: tools/call",
      "Transports: stdio (stdin/stdout) & Streamable HTTP (POST /mcp)",
    ],
    mcpToolName: "tools/list",
    sampleParams: {
      cursor: null,
    },
    sampleResponseData: {
      simulationNote: "(Simulert eksempel) Lokal sandkasse-respons",
      tools: [
        {
          name: "kundesvar.sok_godkjent_kunnskap",
          description: "Søker i bedriftens forhåndsgodkjente svardokumenter (skrivebeskyttet)",
          readOnlyHint: true,
        },
        {
          name: "epost.opprett_utkast_til_kontroll",
          description: "Oppretter svarutkast som krever menneskelig godkjenning før sending",
          readOnlyHint: false,
        },
      ],
    },
    humanGateNote:
      "Skriveoperasjoner og utgående kundemeldinger stoppes i policy-laget inntil en ansatt har kontrollert og godkjent utkastet.",
  },
  {
    id: "google-calendar-v3",
    name: "Google Calendar API v3",
    category: "Kalender & Timebestilling",
    statusLabel: "Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)",
    authMethod:
      "OAuth 2.0 Bearer-token (scopes: https://www.googleapis.com/auth/calendar.readonly og calendar.events)",
    docsUrl: "https://developers.google.com/calendar/api/v3/reference/freebusy/query",
    protocolSummary:
      "HTTPS REST/JSON-grensesnitt der freeBusy.query returnerer opptatte tidsintervaller uten å eksponere konfidensielle møtetitler, og events.insert oppretter avtaler med RFC3339-tidssoner.",
    keyEndpoints: [
      "POST https://www.googleapis.com/calendar/v3/freeBusy",
      "POST https://www.googleapis.com/calendar/v3/calendars/{calendarId}/events",
    ],
    mcpToolName: "google_calendar_freebusy_query",
    sampleParams: {
      timeMin: "2026-12-02T08:00:00+01:00",
      timeMax: "2026-12-02T16:00:00+01:00",
      timeZone: "Europe/Oslo",
      items: [{ id: "primary" }],
    },
    sampleResponseData: {
      kind: "calendar#freeBusy",
      simulationNote: "(Simulert eksempel) Ingen ekte Google-konto er tilkoblet",
      calendars: {
        primary: {
          busy: [
            {
              start: "2026-12-02T10:00:00+01:00",
              end: "2026-12-02T11:00:00+01:00",
            },
          ],
        },
      },
      suggestedFreeWindows: [
        "2026-12-02T09:00:00+01:00",
        "2026-12-02T13:00:00+01:00",
      ],
    },
    humanGateNote:
      "Ledig/opptatt-sjekk (freeBusy.query) er skrivebeskyttet, mens invitasjoner med eksterne deltakere valideres mot dobbeltbooking og avtalte bookingregler.",
  },
  {
    id: "microsoft-graph",
    name: "Microsoft Graph API v1.0 (Outlook E-post & Kalender)",
    category: "E-post & Microsoft 365",
    statusLabel: "Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)",
    authMethod:
      "Microsoft Identity Platform OAuth 2.0 Bearer-token (delegert/app: Mail.ReadWrite, Calendars.ReadWrite)",
    docsUrl: "https://learn.microsoft.com/graph/api/calendar-list-calendarview",
    protocolSummary:
      "REST-endepunkter i Microsoft 365 for lesing av innkommende e-post (/me/messages), klargjøring av utkast og tidsvindu-oppslag av kalenderhendelser (/me/calendarView) med Prefer: outlook.timezone.",
    keyEndpoints: [
      "GET https://graph.microsoft.com/v1.0/me/messages",
      "GET https://graph.microsoft.com/v1.0/me/calendarView?startDateTime={start}&endDateTime={end}",
      "POST https://graph.microsoft.com/v1.0/me/events",
    ],
    mcpToolName: "msgraph_stage_mail_draft",
    sampleParams: {
      mailbox: "kundemottak@nordvik-eksempel.no",
      replyToMessageId: "AAMkSimulertMelding01",
      saveAsDraftOnly: true,
      preferTimezone: "W. Europe Standard Time",
    },
    sampleResponseData: {
      id: "AAMkSimulertUtkast99",
      isDraft: true,
      subject: "SV: Forespørsel om årsoppgjør og bilagsflyt (Simulert eksempel)",
      status: "lagret_i_utkastmappe_ikke_sendt",
      simulationNote: "(Simulert eksempel)",
    },
    humanGateNote:
      "Arbeidsflyten lagrer kun kladd (isDraft: true) i postboksen; utsending krever at ansvarlig medarbeider kontrollerer og sender meldingen.",
  },
  {
    id: "hubspot-crm-v3",
    name: "HubSpot CRM API v3",
    category: "CRM & Oppfølging",
    statusLabel: "Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)",
    authMethod:
      "Private App Access Token eller OAuth 2.0 Bearer-token (crm.objects.contacts.read/write, crm.objects.deals.write)",
    docsUrl: "https://developers.hubspot.com/docs/reference/api/crm/objects/contacts",
    protocolSummary:
      "REST/JSON-endepunkter mot https://api.hubapi.com for duplikatsøk på e-post, registrering av kontaktpersoner (/crm/v3/objects/contacts) og opprettelse av salgsmuligheter (/crm/v3/objects/deals).",
    keyEndpoints: [
      "POST https://api.hubapi.com/crm/v3/objects/contacts/search",
      "POST https://api.hubapi.com/crm/v3/objects/contacts",
      "POST https://api.hubapi.com/crm/v3/objects/deals",
    ],
    mcpToolName: "hubspot_check_and_stage_lead",
    sampleParams: {
      email: "post@kystbygg-eksempel.no",
      firstname: "Morten",
      lastname: "Vik",
      company: "Kystbygg Service AS (Simulert eksempel)",
      dealstage: "appointmentscheduled",
    },
    sampleResponseData: {
      duplicateDetected: false,
      stagedContactId: "hs-sim-3019",
      stagedDealName: "Kartlegging av servicehenvendelser (Simulert eksempel)",
      requiresAdvisorCheck: true,
    },
    humanGateNote:
      "Ved treff på eksisterende e-post eller manglende telefon/behov legges kortet i kolonnen «Trenger sjekk» i stedet for å overskrive eksisterende kundedata.",
  },
  {
    id: "tripletex-v2",
    name: "Tripletex API v2",
    category: "Norsk ERP & Ordregrunnlag",
    statusLabel: "Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)",
    authMethod:
      "PUT /v2/token/session/:create (consumerToken + employeeToken -> sessionToken) brukt i HTTP Basic Auth (0:<sessionToken>)",
    docsUrl: "https://developer.tripletex.no/",
    protocolSummary:
      "Norsk økonomi- og ordresystem der integrasjonen veksler inn nøkler i en tidsbegrenset sessionToken og bruker HTTP Basic Auth mot /v2/customer og /v2/order.",
    keyEndpoints: [
      "PUT https://tripletex.no/v2/token/session/:create",
      "GET https://tripletex.no/v2/customer",
      "POST https://tripletex.no/v2/order",
    ],
    mcpToolName: "tripletex_prepare_order_draft",
    sampleParams: {
      customerEmail: "faktura@kystbygg-eksempel.no",
      customerName: "Kystbygg Service AS (Simulert eksempel)",
      orderSummary: "Utkast til oppdragsbekreftelse – taksjekk",
      allowDirectInvoice: false,
    },
    sampleResponseData: {
      customerMatch: {
        id: 1084,
        name: "Kystbygg Service AS (Simulert eksempel)",
      },
      draftOrder: {
        status: "utkast_klargjort",
        invoiced: false,
      },
      simulationNote: "(Simulert eksempel) Ingen ordre eller faktura er bokført",
    },
    humanGateNote:
      "Fakturering og regnskapsføring er alltid låst bak manuell kontroll hos regnskapsfører eller oppdragsansvarlig.",
  },
  {
    id: "twilio-webhooks",
    name: "Twilio Voice & Messaging Webhooks",
    category: "Telefoni & SMS-varsling",
    statusLabel: "Simulert arkitektureksempel (ikke offisiell Svarflyt-connector)",
    authMethod:
      "HMAC-SHA1 validering av X-Twilio-Signature på innkommende HTTP POST (application/x-www-form-urlencoded) + API Auth Token",
    docsUrl: "https://www.twilio.com/docs/voice/webhooks",
    protocolSummary:
      "Innkommende anrop og SMS trigger signerte HTTP POST-webhooks som besvares med TwiML-XML (<Say>, <Gather>, <Dial>) for talemelding, tastevalg eller viderekobling.",
    keyEndpoints: [
      "POST https://<bedriftens-mottak>/webhooks/twilio/voice (X-Twilio-Signature)",
      "TwiML XML: <Response><Say> / <Gather> / <Dial></Response>",
      "POST https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json",
    ],
    mcpToolName: "twilio_stage_call_followup_sms",
    sampleParams: {
      callSid: "CA_SIMULERT_4401",
      from: "+47 40 00 01 12",
      callerCompany: "Kystbygg Service AS (Simulert eksempel)",
      urgency: "høy",
      requireHumanApprovalBeforeSms: true,
    },
    sampleResponseData: {
      signatureValid: true,
      twimlPreview:
        "<Response><Say language=\"nb-NO\">Hei! Vi er opptatt akkurat nå, men har registrert henvendelsen din.</Say></Response>",
      stagedSmsStatus: "venter_medarbeidergodkjenning",
      simulationNote: "(Simulert eksempel) Ingen ekte SMS eller telefonsamtale er utført",
    },
    humanGateNote:
      "Hasteanrop rutes til menneskelig vakttelefon via <Dial>, og oppfølgings-SMS med konkret lovnad godkjennes av medarbeider før sending.",
  },
]);

export const PRIVACY_NOTICE = Object.freeze({
  controllerNote:
    "Dette interaktive produkt-showroomet på https://tussienorway.github.io/svarflyt.no/ er en frittstående teknisk prototype som kjører 100 % lokalt i din egen nettleser.",
  zeroTrackingNote:
    "Showroomet har streng Content Security Policy (default-src 'self'), laster ingen tredjeparts-skript eller eksterne fonter, og inneholder verken Google Analytics, Microsoft Clarity eller informasjonskapsler.",
  localStoragePolicy:
    "Som standard (uten samtykke) lagres alt du tester kun midlertidig i nettleserens arbeidsminne og tilbakestilles når du lukker eller laster siden på nytt. Kun hvis du eksplisitt aktiverer lokal lagring i personverndialogen, lagres tilstanden lokalt i din nettleser under nøkkelen svarflyt_showroom_prototype_v1. Skrur du av valget eller klikker «Slett lokalt lagrede data», slettes nøkkelen umiddelbart.",
  officialPrivacySummary:
    "På den offisielle nettsiden https://svarflyt.no/ oppgir Svarflyt at innsendte kontaktskjemaer lagrer navn, bedrift, e-post og melding for å besvare henvendelsen (uten sensitive opplysninger), og at hovedsiden svarflyt.no benytter Google Analytics og Microsoft Clarity til forbedring av nettsiden.",
  officialContact: "Jonathan@svarflyt.no",
});

export const INITIAL_DEMO_FIXTURES = Object.freeze({
  calls: [
    {
      id: "call-sim-101",
      callerName: "Morten Vik (Simulert eksempel)",
      company: "Kystbygg Service AS (Simulert eksempel)",
      phone: "+47 40 00 01 12",
      receivedAt: "09:14",
      urgency: "høy",
      intent: "Hasteoppdrag / befaring ved lekkasje",
      transcript:
        "Hei, det er Morten fra Kystbygg Service AS (Simulert eksempel). Vi står på et næringsbygg i Kristiansand med vanninntrenging rundt takhatt og trenger avklaring på om dere har kapasitet til befaring i ettermiddag.",
      smsDraft:
        "Hei Morten! Vi har registrert henvendelsen fra Kystbygg Service AS om befaring i dag. En prosjektleder sjekker ledig kapasitet nå og ringer deg tilbake innen kl. 10:00. (Simulert eksempel)",
      recommendedOwner: "Vaktansvarlig prosjektleder",
      approved: false,
      status: "venter_godkjenning",
      simulationLabel: "Simulert eksempel – ikke ekte samtale",
    },
    {
      id: "call-sim-102",
      callerName: "Ingrid Solheim (Simulert eksempel)",
      company: "Nordvik Regnskap AS (Simulert eksempel)",
      phone: "+47 40 00 02 45",
      receivedAt: "10:38",
      urgency: "normal",
      intent: "Forespørsel om kartlegging av e-post- og oppgaveflyt",
      transcript:
        "Hei! Ingrid fra Nordvik Regnskap AS (Simulert eksempel) her. Vi bruker mye tid på å flytte kundehenvendelser fra felles innboks over til oppgavelisten vår. Kan vi avtale en kort prat neste uke?",
      smsDraft:
        "Hei Ingrid! Takk for samtalen fra Nordvik Regnskap AS. Vi sender deg straks forslag til to ledige tidspunkter neste uke på e-post. (Simulert eksempel)",
      recommendedOwner: "Rådgiver nye bedriftskunder",
      approved: false,
      status: "venter_godkjenning",
      simulationLabel: "Simulert eksempel – ikke ekte samtale",
    },
  ],

  chatKnowledge: [
    {
      id: "kb-epost-kundesvar",
      quickQuestion: "Hvordan fungerer Svarflyt når vi får mange e-poster?",
      keywords: ["e-post", "epost", "e-poster", "innboks", "kundesvar", "samme spørsmål", "svare"],
      answer:
        "Svarflyt kartlegger hvilke spørsmål som går igjen hos dere og bygger en arbeidsflyt som henter utkast fra dokumenter dere allerede har godkjent. En medarbeider sjekker forslaget før noe sendes ut. (Simulert eksempel basert på svarflyt.no)",
      source: "Offisiell tjenesteoversikt på svarflyt.no – Kundesvar & Rutinearbeid (Simulert eksempel)",
      escalateToHuman: false,
    },
    {
      id: "kb-rutinearbeid-dobbeltarbeid",
      quickQuestion: "Kan vi slippe å kopiere kundedata mellom e-post og systemer?",
      keywords: ["kopiere", "dobbeltarbeid", "rutinearbeid", "system", "crm", "oppgave", "registrere"],
      answer:
        "Ja – under området Rutinearbeid ser Svarflyt på hvordan navn, behov og frister kan hentes ut fra meldingen og klargjøres på riktig sted, med varsel når opplysninger mangler eller må kontrolleres av en ansatt. (Simulert eksempel)",
      source: "Offisiell tjenesteoversikt på svarflyt.no – Rutinearbeid (Simulert eksempel)",
      escalateToHuman: false,
    },
    {
      id: "kb-timebestilling-kalender",
      quickQuestion: "Hvordan unngår vi frem og tilbake om møtetidspunkter?",
      keywords: ["time", "timebestilling", "kalender", "avtale", "ledig", "booking", "påminnelse"],
      answer:
        "Svarflyt tilpasser oppsettet til kalenderen dere bruker i dag slik at kunden kan velge blant ledige tider, med ryddige bekreftelser, påminnelser og forslag til oppfølging når kunden ikke har svart. (Simulert eksempel)",
      source: "Offisiell tjenesteoversikt på svarflyt.no – Timebestilling (Simulert eksempel)",
      escalateToHuman: false,
    },
    {
      id: "kb-komme-i-gang",
      quickQuestion: "Må vi kunne AI eller velge verktøy før vi tar kontakt?",
      keywords: ["komme i gang", "starte", "verktøy", "usikker", "tidstyv", "forslag"],
      answer:
        "Nei. Hos Svarflyt kommer behovet først og verktøyene etterpå: dere forteller hva som stjeler tid i hverdagen, og får et konkret forslag å ta stilling til før noe bygges. (Simulert eksempel)",
      source: "Offisiell tjenesteoversikt på svarflyt.no – Hjelp i gang (Simulert eksempel)",
      escalateToHuman: false,
    },
    {
      id: "kb-eskalering-pris-og-person",
      quickQuestion: "Kan jeg snakke med et menneske for å avklare fastpris?",
      keywords: ["menneske", "rådgiver", "snakke med", "person", "forhandle", "rabatt", "fastpris", "pris", "tilbud"],
      answer:
        "Spørsmål om pris, rabatt, kontraktsvilkår eller ønske om å snakke direkte med en person sendes videre til medarbeider med sammendrag av samtalen, slik at ingenting loves automatisk og du slipper å forklare alt på nytt. (Simulert eksempel)",
      source: "Svarflyt-prinsipp for menneske-i-løkken og eskalering på svarflyt.no (Simulert eksempel)",
      escalateToHuman: true,
      escalationReason:
        "Prisforhandling eller ønske om direkte kontakt krever alltid menneskelig oppfølging (f.eks. via Jonathan@svarflyt.no i virkeligheten).",
    },
  ],

  calendarSlots: [
    {
      id: "slot-tue-0900",
      weekday: "Tirsdag",
      dayLabel: "Tirsdag 2. des",
      date: "2026-12-02",
      startTime: "09:00",
      endTime: "09:45",
      startIso: "2026-12-02T09:00:00+01:00",
      endIso: "2026-12-02T09:45:00+01:00",
      advisor: "Rådgiver – Kartlegging (Simulert eksempel)",
      available: true,
      busyNote: null,
    },
    {
      id: "slot-tue-1030",
      weekday: "Tirsdag",
      dayLabel: "Tirsdag 2. des",
      date: "2026-12-02",
      startTime: "10:30",
      endTime: "11:15",
      startIso: "2026-12-02T10:30:00+01:00",
      endIso: "2026-12-02T11:15:00+01:00",
      advisor: "Rådgiver – Kartlegging (Simulert eksempel)",
      available: false,
      busyNote: "Opptatt i kalender – eksisterende arbeidsmøte (Simulert eksempel)",
    },
    {
      id: "slot-wed-0930",
      weekday: "Onsdag",
      dayLabel: "Onsdag 3. des",
      date: "2026-12-03",
      startTime: "09:30",
      endTime: "10:15",
      startIso: "2026-12-03T09:30:00+01:00",
      endIso: "2026-12-03T10:15:00+01:00",
      advisor: "Rådgiver – Kartlegging (Simulert eksempel)",
      available: true,
      busyNote: null,
    },
    {
      id: "slot-wed-1300",
      weekday: "Onsdag",
      dayLabel: "Onsdag 3. des",
      date: "2026-12-03",
      startTime: "13:00",
      endTime: "13:45",
      startIso: "2026-12-03T13:00:00+01:00",
      endIso: "2026-12-03T13:45:00+01:00",
      advisor: "Rådgiver – Kartlegging (Simulert eksempel)",
      available: true,
      busyNote: null,
    },
    {
      id: "slot-thu-1000",
      weekday: "Torsdag",
      dayLabel: "Torsdag 4. des",
      date: "2026-12-04",
      startTime: "10:00",
      endTime: "10:45",
      startIso: "2026-12-04T10:00:00+01:00",
      endIso: "2026-12-04T10:45:00+01:00",
      advisor: "Rådgiver – Kartlegging (Simulert eksempel)",
      available: false,
      busyNote: "Opptatt i kalender – kundegjennomgang (Simulert eksempel)",
    },
    {
      id: "slot-thu-1400",
      weekday: "Torsdag",
      dayLabel: "Torsdag 4. des",
      date: "2026-12-04",
      startTime: "14:00",
      endTime: "14:45",
      startIso: "2026-12-04T14:00:00+01:00",
      endIso: "2026-12-04T14:45:00+01:00",
      advisor: "Rådgiver – Kartlegging (Simulert eksempel)",
      available: true,
      busyNote: null,
    },
    {
      id: "slot-fri-0900",
      weekday: "Fredag",
      dayLabel: "Fredag 5. des",
      date: "2026-12-05",
      startTime: "09:00",
      endTime: "09:45",
      startIso: "2026-12-05T09:00:00+01:00",
      endIso: "2026-12-05T09:45:00+01:00",
      advisor: "Rådgiver – Kartlegging (Simulert eksempel)",
      available: true,
      busyNote: null,
    },
  ],

  leads: [
    {
      id: "lead-sim-201",
      name: "Astrid Bø (Simulert eksempel)",
      company: "Sørlandet Tannhelse (Simulert eksempel)",
      email: "astrid@sorlandet-tannhelse.eksempel.no",
      phone: "+47 40 00 03 19",
      need: "Færre telefonavbrudd i resepsjonen og enklere endring av timeavtaler (Simulert eksempel)",
      stage: "ny",
      source: "Nettsideskjema (Simulert eksempel)",
      missingFields: [],
      duplicateOf: null,
    },
    {
      id: "lead-sim-202",
      name: "Ingrid Solheim (Simulert eksempel)",
      company: "Nordvik Regnskap AS (Simulert eksempel)",
      email: "ingrid@nordvik-eksempel.no",
      phone: "",
      need: "Automatisk uthenting av oppgaver og frister fra kunde-e-poster (Simulert eksempel)",
      stage: "trenger_sjekk",
      source: "E-postmottak (Simulert eksempel)",
      missingFields: ["phone"],
      duplicateOf: null,
    },
    {
      id: "lead-sim-203",
      name: "Espen Lunde (Simulert eksempel)",
      company: "Kystbygg Service AS (Simulert eksempel)",
      email: "espen@kystbygg-eksempel.no",
      phone: "+47 40 00 04 88",
      need: "Samle serviceforespørsler fra e-post og telefon på ett sted før oppdragsfordeling (Simulert eksempel)",
      stage: "klar",
      source: "Innkommende henvendelse (Simulert eksempel)",
      missingFields: [],
      duplicateOf: null,
    },
    {
      id: "lead-sim-204",
      name: "Silje Haug (Simulert eksempel)",
      company: "Vestfjord Elektro AS (Simulert eksempel)",
      email: "silje@vestfjord-eksempel.no",
      phone: "+47 40 00 05 21",
      need: "Oppfølging av utsendte tilbud som venter på svar fra kunde (Simulert eksempel)",
      stage: "avtalt",
      source: "Kartleggingssamtale (Simulert eksempel)",
      missingFields: [],
      duplicateOf: null,
    },
  ],

  emailThreads: [
    {
      id: "thread-sim-301",
      senderName: "Ingrid Solheim (Simulert eksempel)",
      company: "Nordvik Regnskap AS (Simulert eksempel)",
      senderEmail: "ingrid@nordvik-eksempel.no",
      subject: "Spørsmål om å samle kundehenvendelser fra felles innboks (Simulert eksempel)",
      receivedAt: "I går kl. 14:22",
      daysWaiting: 1,
      lastMessage:
        "Hei! Vi er tolv ansatte i Nordvik Regnskap AS (Simulert eksempel) og bruker mye tid på å kopiere beskjeder fra post@-innboksen over i oppgavelisten vår. Hvordan pleier dere å gå frem for å vurdere en slik arbeidsflyt?",
      contextSummary:
        "Ønsker å slippe dobbeltarbeid mellom e-post og oppgavesystem. Ingen prisløfter skal gis uten gjennomgang.",
      recommendedTone: "Konkret med tider",
      status: "venter_svar",
    },
    {
      id: "thread-sim-302",
      senderName: "Astrid Bø (Simulert eksempel)",
      company: "Sørlandet Tannhelse (Simulert eksempel)",
      senderEmail: "astrid@sorlandet-tannhelse.eksempel.no",
      subject: "Oppfølging: Enklere timebestilling og påminnelser (Simulert eksempel)",
      receivedAt: "For 4 dager siden",
      daysWaiting: 4,
      lastMessage:
        "Takk for sist! Vi skulle se internt på hvilke dager som passer for en 30-minutters gjennomgang av timebestillingsrutinene våre i Sørlandet Tannhelse (Simulert eksempel).",
      contextSummary:
        "Kunden ba om tid til intern sjekk for 4 dager siden. Vennlig påminnelse med konkrete tidsluker passer godt.",
      recommendedTone: "Påminnelse",
      status: "venter_oppfølging",
    },
    {
      id: "thread-sim-303",
      senderName: "Morten Vik (Simulert eksempel)",
      company: "Kystbygg Service AS (Simulert eksempel)",
      senderEmail: "morten@kystbygg-eksempel.no",
      subject: "Håndtering av telefon og e-post når prosjektledere er på byggeplass (Simulert eksempel)",
      receivedAt: "I dag kl. 08:45",
      daysWaiting: 0,
      lastMessage:
        "Hei, vi mister av og til oversikten når tre kunder ringer samtidig mens folk står på taket. Kan dere fortelle kort hvordan et første steg ser ut hos dere? Hilsen Morten, Kystbygg Service AS (Simulert eksempel).",
      contextSummary:
        "Ny henvendelse om kundesvar og rutinearbeid ved travle perioder på byggeplass.",
      recommendedTone: "Vennlig og kort",
      status: "venter_svar",
    },
  ],

  automationRules: [
    {
      id: "rule-sim-401",
      name: "Sorter innkommende tilbudsforespørsel på e-post (Simulert eksempel)",
      trigger: "ny_epost",
      condition: "inneholder 'tilbud', 'pris' eller 'kartlegging'",
      action: "Trekk ut kontaktfelter til CRM-utkast og lag svarforslag i utkastmappe",
      requireHumanApproval: true,
      enabled: true,
      simulationLabel: "Simulert eksempel",
    },
    {
      id: "rule-sim-402",
      name: "Varsle vaktansvarlig ved ubesvart hasteanrop (Simulert eksempel)",
      trigger: "ubesvart_anrop",
      condition: "inneholder 'haster', 'lekkasje' eller 'akutt'",
      action: "Flagg høy prioritet, klargjør SMS-kvittering og stopp for medarbeidersjekk",
      requireHumanApproval: true,
      enabled: true,
      simulationLabel: "Simulert eksempel",
    },
    {
      id: "rule-sim-403",
      name: "Klargjør påminnelse 24 timer før bekreftet møte (Simulert eksempel)",
      trigger: "ny_kalenderbooking",
      condition: "bekreftet tidsluke med gyldig e-postadresse",
      action: "Planlegg 24t-påminnelse og legg ved .ics-kalenderdetaljer",
      requireHumanApproval: false,
      enabled: true,
      simulationLabel: "Simulert eksempel",
    },
    {
      id: "rule-sim-404",
      name: "Foreslå oppfølging når e-posttråd har ventet i 4 dager (Simulert eksempel)",
      trigger: "ubesvart_epost_4d",
      condition: "ingen nye svar registrert i tråden på 96 timer",
      action: "Generer vennlig påminnelsesutkast og be rådgiver kontrollere om kunden allerede har svart",
      requireHumanApproval: true,
      enabled: false,
      simulationLabel: "Simulert eksempel",
    },
  ],
});
