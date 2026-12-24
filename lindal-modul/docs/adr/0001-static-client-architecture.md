# 0001. 100 % statisk klientarkitektur på GitHub Pages

Plattformen kjører utelukkende som statisk HTML, CSS og JavaScript på GitHub Pages uten egen backend-server, database eller innlogging. Alle geodataoppslag (Kartverket/Geonorge, Overpass), regelberegninger, 3D-visualisering, solstudier og IFC/glTF/CSV-eksport skjer direkte i brukerens nettleser, med deling via URL-tilstand og eksportfiler.

## Considered Options

- **Egen backend (Node/Python API + database + brukerinnlogging):** Ville gitt skylagring av prosjekter og skjult API-nøkler for sentral LLM- eller Jev-inference, men introduserer serverdrift, kostnader, personvernansvar (GDPR) og driftsrisiko.
- **Statisk klientarkitektur (valgt):** Gir null serverkostnad, ingen cookies eller sporing av privatpersoners adressesøk, umiddelbar oppstart og enkel drift via GitHub Pages.

## Consequences

- Jev Regelmotor kjører deterministiske regler + kalibrert simulering lokalt uten ekte backend-nøkkel (tydelig merket i UI), og AI-chat bruker lokal sanntidsmotor med valgfri tilkobling til lokal Llama (`127.0.0.1:8080`) eller brukerens egen Gemini-nøkkel.
- Felles prosjekttilstand mellom sidene må leve i nettleseren (`localStorage` og komprimert URL-tilstand), ikke i en serverdatabase.
