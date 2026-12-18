(function (root) {
  "use strict";

  var KB = [
    {
      id: "gratis-advokat",
      title: "Gratis advokat & fri sakførsel (rettshjelploven)",
      patterns: ["17", "16", "11", "rettshjelploven", "advokatenhjelperdeg", "kjetil@advokatsorensen.no", "advokatbenestad", "advokatsylte", "adv-kh", "otved"],
      keywords: ["gratis", "advokat", "betaler", "koster", "penger", "fri", "sakforsel", "rettsråd", "rettsrad", "rettshjelp", "behovsprov", "agder", "kristiansand", "arendal", "sorensen", "benestad", "sylte", "knutsen", "hoel", "grimstadadvokatene", "tvedt", "hogevold", "skjema", "inntekt", "formue"],
      answer:
        "Staten betaler 100 % av advokatutgiftene uten behovsprøving (uavhengig av inntekt og formue):\n" +
        "• Rettshjelploven § 17 tredje ledd nr. 2: Fri sakførsel uten behovsprøving i saker for Barneverns- og helsenemnda etter bvl. kap. 14 — både for mor (Heidi) og for David (14) og Mali (12) når nemnda innvilger partsrettigheter etter § 12-3 annet ledd.\n" +
        "• Rettshjelploven § 16: Fri sakførsel uten behovsprøving ved overprøving i domstolene.\n" +
        "• Rettshjelploven § 11 første ledd: Fritt rettsråd uten behovsprøving bl.a. ved visse akuttvedtak eller forberedt nemndssak som ikke oversendes.\n" +
        "• Praktisk: Heidi trenger ikke fylle ut tungt statlig skjema — valgt advokat sender kravet direkte til nemnda.\n" +
        "• Verifiserte Agder-kontorer: Sørensen Advokater AS (kjetil@advokatsorensen.no, 99 37 72 63), Benestad MNA (post@advokatbenestad.no, 92 24 81 02), Sylte AS (post@advokatsylte.no, 22 20 50 40), Knutsen & Hoel (https://adv-kh.no), GrimstadAdvokatene (otved@online.no, 924 11 099 / 37 25 02 00), eller advokatenhjelperdeg.no."
    },
    {
      id: "partsrettigheter",
      title: "Partsrettigheter og egen advokat for David (14) og Mali (12)",
      patterns: ["12-3", "partsrettighet", "egen advokat", "uavhengig advokat"],
      keywords: ["david", "mali", "14", "12", "15", "part", "partsrett", "partsrettigheter", "egen", "separat", "ungdom", "ungdommene", "nemnda", "annat", "annet", "forste", "første", "kontor"],
      answer:
        "Hovedregelen i barnevernsloven § 12-3 første ledd er 15 år for automatisk partsstatus. Fordi David (14) og Mali (12) er under 15 år, er de ikke parter automatisk — men etter bvl. § 12-3 annet ledd kan Barneverns- og helsenemnda innvilge barn under 15 år partsrettigheter «dersom hensynet til barnet tilsier det».\n" +
        "• Når nemnda innvilger partsrettigheter, får David og Mali egen, uavhengig advokat dekket av staten (rettshjelploven § 17 tredje ledd nr. 2) og fullt dokumentinnsyn.\n" +
        "• Viktig: David og Mali skal ha et annet advokatkontor enn mors (Heidis) advokat for å sikre full uavhengighet."
    },
    {
      id: "medvirkning-tillitsperson",
      title: "Barnets mening, «stor vekt» og tillitsperson (§ 1-4 & bl. § 31)",
      patterns: ["1-4", "31", "104", "tillitsperson"],
      keywords: ["mening", "medvirkning", "hørt", "hort", "vekt", "stor", "barnelova", "grunnloven", "barnekonvensjonen", "bk", "alder", "modenhet", "samtale", "mote", "møte", "tillit"],
      answer:
        "Lovgrunnlaget for å lytte til David (14) og Mali (12) er presist todelt:\n" +
        "• Barnevernsloven § 1-4: Barn har rett til å medvirke i alle forhold som vedrører dem, og barnets mening skal tillegges vekt «i samsvar med barnets alder og modenhet».\n" +
        "• Barnevernsloven § 1-4 femte ledd: Barnet har rett til å ha med seg en person det har særlig tillit til (tillitsperson) i møter med barnevernet.\n" +
        "• Barnelova § 31 tredje ledd, Grunnloven § 104 og BK art. 12: Normen om at det skal legges «stor vekt» på barnets mening ved fylte 12 år står i barnelova § 31 (3) og brukes sammen med Grl. § 104 og BK art. 12."
    },
    {
      id: "tilbakeforing-5-7",
      title: "Tilbakeføring, tvillingbeviset og 12-månedersfristen (§ 5-7, § 8-3, § 8-7)",
      patterns: ["5-7", "1-5", "8-3", "8-7", "12-maned", "12-mnd"],
      keywords: ["tilbakeforing", "tilbakeføring", "opphev", "oppheving", "hjem", "tvilling", "tvillingene", "tvillingjentene", "omsorgsevne", "omsorg", "frist", "12", "maneder", "måneder", "tilknytning", "ettervern", "oppfolging", "oppfølging", "sosken", "søsken", "minste", "inngrep"],
      answer:
        "Krav om å få David (14) og Mali (12) hjem fremmes etter barnevernsloven § 5-7:\n" +
        "• § 5-7 første ledd: Nemnda skal oppheve omsorgsovertakelsen når det er overveiende sannsynlig at mor kan gi forsvarlig omsorg. Heidis uanmerkede, fulle daglige omsorg for tvillingjentene (15 mnd.) hjemme uten inngrep fra barnevernet er et sterkt, objektivt bevis på aktuell omsorgsevne.\n" +
        "• § 5-7 annet ledd (tilknytningssperren) og § 1-5: David og Mali ønsker selv å flytte hjem til mor og tvillingsøstrene, og familiens bånd vernes av § 1-5 og EMK art. 8.\n" +
        "• § 5-7 tredje ledd: Partene kan ikke kreve ny nemndsbehandling dersom saken er behandlet av nemnd/domstol de siste 12 månedene fra endelig vedtak.\n" +
        "• § 8-3 og § 8-7: Barnevernet plikter løpende å legge til rette for tilbakeføring (§ 8-3), og skal ved oppheving tilby frivillig oppfølging i inntil 6 måneder etter hjemflytting (§ 8-7)."
    },
    {
      id: "presedens-emd-hr",
      title: "Presedens: Strand Lobben (37283/13), Høyesterett & EMD",
      patterns: ["37283/13", "hr-2020-661-s", "hr-2020-662-s", "hr-2020-663-s", "hr-2020-1788-a", "hr-2021-474-a", "hr-2021-475-a", "hr-2021-476-a"],
      keywords: ["presedens", "dom", "dommer", "strand", "lobben", "emd", "hoyesterett", "høyesterett", "storkammer", "k.o.", "v.m.", "pedersen", "abdi", "ibrahim", "emk", "art", "8", "gjenforening", "samvaer", "samvær", "nytt", "barn", "tvilling"],
      answer:
        "Sentral, verifisert rettspraksis som støtter Heidis sak:\n" +
        "• EMD Storkammer Strand Lobben m.fl. mot Norge (10.09.2019, sak nr. 37283/13): Krenkelse av EMK art. 8 fordi myndighetene ikke vurderte morens positive utvikling og det nye barnet hun tok hånd om. Direkte parallell til at Heidi i dag har full daglig omsorg for tvillingjentene (15 mnd.) hjemme.\n" +
        "• Høyesterett HR-2020-661-S, HR-2020-662-S og HR-2020-663-S (27.03.2020): Krever bred, oppdatert helhetsvurdering av endret omsorgsevne og nye barn i hjemmet, og at gjenforeningsmålet holdes levende.\n" +
        "• HR-2020-1788-A (15.09.2020): Tilbakeføring kan bare nektes ved reell og kvalifisert risiko for alvorlig skade; eldre barns egne ønsker veier tungt.\n" +
        "• HR-2021-474-A, HR-2021-475-A og HR-2021-476-A (02.03.2021): Så mye samvær som mulig uten å skade barnets beste så lenge gjenforeningsmålet består.\n" +
        "• Andre EMD-fellelser mot Norge under EMK art. 8: K.O. og V.M. (2019), Pedersen m.fl. (2020) og Abdi Ibrahim (2021)."
    },
    {
      id: "innsyn-begrunnelse",
      title: "Dokumentinnsyn (§ 12-6 / fvl. §§ 18–19) og begrunnelsesplikt (§ 12-5)",
      patterns: ["12-5", "12-6", "12-1", "18", "19", "41"],
      keywords: ["innsyn", "dokument", "dokumenter", "journal", "barnesamtale", "barnesamtaler", "referat", "begrunnelse", "begrunnelsesplikt", "vedtak", "fvl", "forvaltningsloven", "ugyldig", "faktagjentakelse"],
      answer:
        "Rett til fullt innsyn og skriftlig begrunnelse:\n" +
        "• Barnevernsloven § 12-6 jf. § 12-1 og forvaltningsloven §§ 18–19: Gir partene rett til innsyn i sakens dokumenter, inkludert referater fra barnesamtaler med David (14) og Mali (12), gjeldende oppfølgingsplan (§ 8-3) og samværsvurderinger.\n" +
        "• Barnevernsloven § 12-5 jf. fvl. § 41: Vedtak skal konkret angi faktiske opplysninger, barnevernsfaglige vurderinger, barnets mening, hvilken vekt den er tillagt, samt vurdering av barnets beste og familiebånd."
    },
    {
      id: "tilsyn-helsetilsynet",
      title: "Tilsynsklage & Grimstad barneverntjenestes tilsynshistorikk",
      patterns: ["2015", "2020", "2022", "4-3", "statsforvalter"],
      keywords: ["tilsyn", "tilsynsklage", "tilsynshistorikk", "helsetilsynet", "statsforvalteren", "klage", "avvik", "lovbrudd", "internkontroll", "faktagjentakelse", "firearsforbehold", "fvl", "17"],
      answer:
        "Tilsynsklage sendes Statsforvalteren i Agder (sfagpost@statsforvalteren.no, tlf. 37 01 75 00) under fvl. § 17, bvl. §§ 1-4, 1-5, 8-3, 12-5 og EMK art. 8.\n" +
        "Grimstad barneverntjenestes verifiserte tilsynshistorikk (Helsetilsynet):\n" +
        "• 2015: Avvik på meldingsbehandling og manglende tilbakemelding til meldere (lukket).\n" +
        "• 2020 (22.–25.09.2020): Konstatert lovbrudd på daværende § 4-3 (undersøkelser) og medvirkning.\n" +
        "• 2022 (17.–18.10.2022): Ingen lovbrudd, avsluttet — men skarp kritikk av at oppfølging skjedde «på tross av, og ikke på grunn av» internkontrollen, og at journaler tidvis hadde «mer faktagjentakelse enn barnevernfaglige vurderinger».\n" +
        "• Aldersforbehold: 2022-rapporten er fire år gammel (per desember 2026) og beviser ikke alene dagens drift, men viser et historisk mønster."
    },
    {
      id: "kontakt-erstatning",
      title: "Offisielle kontaktpunkter & arbeidsgiveransvar (skl. § 2-1)",
      patterns: ["38 07 70 00", "37 01 75 00", "973 674 455", "2-1"],
      keywords: ["kontakt", "telefon", "adresse", "epost", "e-post", "nemnd", "grimstad", "moheim", "johnsen", "simonsen", "erstatning", "skadeserstatningsloven", "arbeidsgiveransvar", "kommunen"],
      answer:
        "Verifiserte kontaktpunkter:\n" +
        "• Grimstad barneverntjeneste: Arendalsveien 23, 4878 Grimstad · postmottak@grimstad.kommune.no (virksomhetsleder Asle Johnsen, saksbehandler Kristian Moheim, barnevernkonsulent Jorid Kolbjørnsrud Simonsen).\n" +
        "• Statsforvalteren i Agder: Postboks 504, 4804 Arendal · tlf. 37 01 75 00 · sfagpost@statsforvalteren.no.\n" +
        "• Barneverns- og helsenemnda i Agder: Tordenskjolds gate 65, 4614 Kristiansand · org.nr. 973 674 455 · tlf. 38 07 70 00 (hverdager 08–15) · kristiansand@bvhn.no.\n" +
        "• Erstatning: Varsel om kommunalt arbeidsgiveransvar fremmes etter skadeserstatningsloven § 2-1."
    },
    {
      id: "startguide",
      title: "Hva gjør Heidi først i dag? (Operativ startguide)",
      patterns: ["starte", "forst", "først", "begynne", "gjøre", "gjore"],
      keywords: ["i dag", "dag", "steg", "plan", "veikart", "hva", "hvordan", "mal", "brev", "kalkulator", "helsestasjon", "fastlege"],
      answer:
        "Anbefalt rekkefølge for Heidi i dag:\n" +
        "1. Gå til «Gratis advokat & Søk» (../advokathjelp/), legg inn dato for siste endelige vedtak for å sjekke 12-månedersfristen i § 5-7 (3), og kontakt en verifisert Agder-advokat (fri sakførsel etter rettshjelploven § 17 (3) nr. 2).\n" +
        "2. Send krav om fullt dokumentinnsyn (§ 12-6 jf. fvl. § 18) og skriftlig begrunnelse (§ 12-5) til Grimstad barneverntjeneste.\n" +
        "3. Hent bekreftelse fra helsestasjon/fastlege på at tvillingjentene (15 mnd.) har trygg daglig omsorg hjemme hos Heidi.\n" +
        "4. Be om at David (14) og Mali (12) får egen advokat (§ 12-3 (2)) og bruker tillitsperson (§ 1-4 (5)) i møter.\n" +
        "5. Bruk presedensen på «Presedens & Dommer» (../presedens/) og se full dokumentasjon på «Dokumentasjon & Lovkrav» (../grimstad-barnevern/)."
    }
  ];

  var STOPWORDS = {
    "og": 1, "i": 1, "pa": 1, "på": 1, "av": 1, "til": 1, "for": 1, "med": 1,
    "om": 1, "er": 1, "det": 1, "en": 1, "et": 1, "ei": 1, "som": 1, "kan": 1,
    "skal": 1, "vil": 1, "har": 1, "hva": 1, "nar": 1, "når": 1, "hvor": 1,
    "hvordan": 1, "hvorfor": 1, "jeg": 1, "vi": 1, "du": 1, "de": 1, "den": 1,
    "seg": 1, "sin": 1, "sine": 1, "eller": 1, "men": 1, "fra": 1, "ved": 1,
    "ikke": 1, "ut": 1, "inn": 1, "at": 1, "aa": 1, "å": 1
  };

  function normalizeText(str) {
    if (!str) return "";
    return String(str)
      .toLowerCase()
      .replace(/§/g, " ")
      .replace(/æ/g, "ae")
      .replace(/ø/g, "o")
      .replace(/å/g, "a")
      .replace(/[.,!?;:()"'«»\[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenize(normStr) {
    if (!normStr) return [];
    var parts = normStr.split(" ");
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (w && !STOPWORDS[w]) {
        out.push(w);
      }
    }
    return out;
  }

  function scoreEntry(entry, normQuery, tokens) {
    var score = 0;
    var i;

    for (i = 0; i < entry.patterns.length; i++) {
      var pat = normalizeText(entry.patterns[i]);
      if (pat && normQuery.indexOf(pat) !== -1) {
        score += 8;
      }
    }

    var normKeywords = [];
    for (i = 0; i < entry.keywords.length; i++) {
      normKeywords.push(normalizeText(entry.keywords[i]));
    }

    for (i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (tok.length < 2) continue;
      for (var j = 0; j < normKeywords.length; j++) {
        var kw = normKeywords[j];
        if (tok === kw) {
          score += 5;
        } else if (tok.length >= 4 && kw.length >= 4 && (kw.indexOf(tok) === 0 || tok.indexOf(kw) === 0)) {
          score += 3;
        }
      }
    }

    return score;
  }

  function searchKB(query) {
    var normQuery = normalizeText(query);
    if (!normQuery) return [];
    var tokens = tokenize(normQuery);
    var results = [];

    for (var i = 0; i < KB.length; i++) {
      var s = scoreEntry(KB[i], normQuery, tokens);
      if (s > 0) {
        results.push({ entry: KB[i], score: s });
      }
    }

    results.sort(function (a, b) {
      return b.score - a.score;
    });

    return results;
  }

  function answerQuestion(query) {
    var hits = searchKB(query);
    if (!hits.length || hits[0].score < 4) {
      return {
        matched: false,
        hits: [],
        text:
          "Jeg fant ingen sikker juridisk dekning for det spørsmålet i den verifiserte kunnskapsbasen for Grimstad-saken, og vil ikke gjette.\n\n" +
          "Du kan spørre meg om:\n" +
          "• Gratis advokat og fri sakførsel (rettshjelploven §§ 17, 16, 11)\n" +
          "• Partsrettigheter og egen advokat for David (14) og Mali (12) (§ 12-3)\n" +
          "• Tilbakeføring, tvillingbeviset og 12-månedersfristen (§ 5-7, § 8-3, § 8-7)\n" +
          "• Presedens (Strand Lobben, HR-2020-661-S, HR-2020-1788-A, HR-2021-474-A)\n" +
          "• Dokumentinnsyn (§ 12-6) og begrunnelsesplikt (§ 12-5)\n" +
          "• Tilsynsklage og Grimstads tilsynshistorikk (2015, 2020, 2022)"
      };
    }

    var text = "**" + hits[0].entry.title + "**\n" + hits[0].entry.answer;
    var used = [hits[0].entry.id];

    if (hits.length > 1 && hits[1].score >= 6 && hits[1].score >= hits[0].score * 0.55) {
      text += "\n\n---\n**" + hits[1].entry.title + "**\n" + hits[1].entry.answer;
      used.push(hits[1].entry.id);
    }

    return {
      matched: true,
      hits: used,
      text: text
    };
  }

  function initWidget() {
    if (typeof document === "undefined" || !document.body) return;
    if (document.getElementById("gs-sekretaer-root")) return;

    var style = document.createElement("style");
    style.textContent =
      "#gs-sekretaer-root{position:fixed;right:18px;bottom:18px;z-index:9999;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;}" +
      "#gs-toggle-btn{background:#2563eb;color:#fff;border:1px solid #60a5fa;border-radius:9999px;padding:0.72rem 1.15rem;font-size:0.9rem;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.45);display:inline-flex;align-items:center;gap:0.45rem;}" +
      "#gs-toggle-btn:hover{background:#1d4ed8;}" +
      "#gs-dialog{display:none;width:min(400px,calc(100vw - 24px));max-height:min(580px,calc(100vh - 90px));background:#0f172a;color:#f1f5f9;border:1px solid rgba(99,102,241,0.4);border-radius:12px;box-shadow:0 18px 42px rgba(0,0,0,0.65);flex-direction:column;overflow:hidden;margin-bottom:10px;}" +
      "#gs-dialog.open{display:flex;}" +
      ".gs-head{background:#131d35;padding:0.85rem 1rem;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;gap:0.5rem;}" +
      ".gs-head strong{font-size:0.95rem;color:#fff;}" +
      ".gs-head small{display:block;font-size:0.74rem;color:#67e8f9;}" +
      "#gs-close-btn{background:transparent;border:1px solid rgba(148,163,184,0.35);color:#cbd5e1;border-radius:6px;padding:0.25rem 0.55rem;cursor:pointer;font-size:0.82rem;}" +
      "#gs-close-btn:hover{color:#fff;border-color:#fff;}" +
      ".gs-chips{padding:0.65rem 0.85rem;display:flex;flex-wrap:wrap;gap:0.4rem;border-bottom:1px solid rgba(255,255,255,0.08);background:#0b1222;}" +
      ".gs-chip{background:#1e293b;color:#cbd5e1;border:1px solid rgba(148,163,184,0.28);border-radius:9999px;padding:0.25rem 0.65rem;font-size:0.75rem;cursor:pointer;}" +
      ".gs-chip:hover{border-color:#06b6d4;color:#fff;}" +
      "#gs-log{flex:1;overflow-y:auto;padding:0.9rem;display:flex;flex-direction:column;gap:0.7rem;font-size:0.85rem;line-height:1.5;}" +
      ".gs-msg{padding:0.65rem 0.8rem;border-radius:8px;white-space:pre-wrap;word-break:break-word;}" +
      ".gs-msg.user{background:#1d4ed8;color:#fff;align-self:flex-end;max-width:86%;}" +
      ".gs-msg.bot{background:#131d35;border:1px solid rgba(255,255,255,0.08);color:#e2e8f0;align-self:flex-start;max-width:95%;}" +
      ".gs-form{display:flex;gap:0.45rem;padding:0.7rem 0.85rem;border-top:1px solid rgba(255,255,255,0.08);background:#0b1222;}" +
      "#gs-input{flex:1;background:#07090e;color:#fff;border:1px solid rgba(148,163,184,0.35);border-radius:6px;padding:0.5rem 0.65rem;font-size:0.86rem;}" +
      "#gs-send{background:#059669;color:#fff;border:1px solid #10b981;border-radius:6px;padding:0.5rem 0.8rem;font-size:0.85rem;font-weight:700;cursor:pointer;}" +
      "@media print{#gs-sekretaer-root{display:none !important;}}";
    document.head.appendChild(style);

    var container = document.createElement("div");
    container.id = "gs-sekretaer-root";

    var chips = [
      "Hvordan få gratis advokat?",
      "Kan David (14) og Mali (12) få egen advokat?",
      "Tvillinger og Strand Lobben",
      "Innsyn i barnesamtaler og § 12-5",
      "Grimstad tilsyn 2022",
      "Hva gjør Heidi først i dag?"
    ];

    var chipHtml = "";
    for (var i = 0; i < chips.length; i++) {
      chipHtml += '<button type="button" class="gs-chip">' + chips[i] + "</button>";
    }

    container.innerHTML =
      '<div id="gs-dialog" role="dialog" aria-modal="false" aria-label="Juridisk sekretær for Grimstad-saken">' +
        '<div class="gs-head">' +
          '<div><strong>Juridisk Sekretær</strong><small>100 % lokal kunnskapsbase · ingen serverlagring</small></div>' +
          '<button type="button" id="gs-close-btn" aria-label="Lukk Juridisk Sekretær">Lukk</button>' +
        '</div>' +
        '<div class="gs-chips" aria-label="Hurtigspørsmål">' + chipHtml + '</div>' +
        '<div id="gs-log" aria-live="polite"></div>' +
        '<form class="gs-form" id="gs-form">' +
          '<input id="gs-input" type="text" placeholder="Still et spørsmål om loven eller saken..." aria-label="Spørsmål til Juridisk Sekretær" />' +
          '<button type="submit" id="gs-send">Send</button>' +
        '</form>' +
      '</div>' +
      '<button type="button" id="gs-toggle-btn" aria-expanded="false" aria-controls="gs-dialog">Spør Juridisk Sekretær</button>';

    document.body.appendChild(container);

    var dialog = document.getElementById("gs-dialog");
    var toggleBtn = document.getElementById("gs-toggle-btn");
    var closeBtn = document.getElementById("gs-close-btn");
    var log = document.getElementById("gs-log");
    var form = document.getElementById("gs-form");
    var input = document.getElementById("gs-input");

    function appendMsg(role, text) {
      var div = document.createElement("div");
      div.className = "gs-msg " + role;
      div.textContent = text;
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
    }

    appendMsg(
      "bot",
      "Hei! Jeg svarer lokalt ut fra verifiserte Lovdata-paragrafer, EMD-/Høyesterettsdommer og Helsetilsynets rapporter i Grimstad-saken. Velg et hurtigspørsmål over eller skriv ditt eget."
    );

    function setOpen(open) {
      if (open) {
        dialog.classList.add("open");
        toggleBtn.setAttribute("aria-expanded", "true");
        input.focus();
      } else {
        dialog.classList.remove("open");
        toggleBtn.setAttribute("aria-expanded", "false");
      }
    }

    toggleBtn.addEventListener("click", function () {
      setOpen(!dialog.classList.contains("open"));
    });

    closeBtn.addEventListener("click", function () {
      setOpen(false);
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && dialog.classList.contains("open")) {
        setOpen(false);
      }
    });

    function handleAsk(q) {
      var trimmed = (q || "").trim();
      if (!trimmed) return;
      appendMsg("user", trimmed);
      var res = answerQuestion(trimmed);
      appendMsg("bot", res.text);
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var val = input.value;
      input.value = "";
      handleAsk(val);
    });

    var chipEls = container.querySelectorAll(".gs-chip");
    for (var j = 0; j < chipEls.length; j++) {
      chipEls[j].addEventListener("click", function () {
        handleAsk(this.textContent);
      });
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initWidget);
    } else {
      initWidget();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      KB: KB,
      normalizeText: normalizeText,
      searchKB: searchKB,
      answerQuestion: answerQuestion
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
