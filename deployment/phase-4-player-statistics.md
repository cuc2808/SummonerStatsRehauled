# Fase 4: fælles spillerstatistik i frontenden

## Funktionalitet

Hovedkonto, offentlige kontoprofiler og valgte tracked accounts genbruger
`AccountPage` og den nye `PlayerStatistics`-sektion. Den viser games played,
winrate, average KDA, CS/min, gold/min, damage/min og kill participation.
`ChampionPerformanceTable` viser spil, winrate og KDA pr. champion med links til
de eksisterende champion-sider. `WinrateDurationChart` viser backendens
varighedsintervaller og en datatabel, som også kan åbnes med tastaturet.

Queue og sample kan vælges som Ranked Solo/Duo, Ranked Flex eller ARAM og seneste
20, 50 eller 100 kvalificerede arkivkampe. De eksisterende ranked-sæsontal vises
fortsat separat. Alle platforme indgår i matchstatistikken, så en spillers kampe
før og efter en region transfer kan være med i samme sample.

Oversigten viser games played, winrate, KDA og CS/min på både hovedkonto og hver
tracked account. Tracked accounts kan sorteres efter navn eller de fire tal.
Numeriske værdier sorteres højeste først, manglende værdier sidst. Lige værdier
bevarer den eksisterende søgerækkefølge/saved order. Søgning og regionsfilter
kan kombineres med sortering. Oversigtens regionsfilter angår den gemte konto;
statistikkens sample omfatter stadig alle kampplatforme.

## Tekniske valg

- `StatisticsApi.js` er grænsen mod statistik-API'et. Den kontrollerer spiller-ID,
  sample, nøgletal og svarstruktur, før data kan vises. HTTP-fejl og ugyldige svar
  bliver synlige fejltilstande. `ApiClient` er nu `.js`, fordi filen ikke indeholder JSX;
  de eksisterende importer og funktioner bevares.
- `usePlayerStatistics` håndterer indlæsning, retry og annullering. Et svar fra en
  tidligere konto, queue, sample eller opdatering bliver ikke vist under et nyt valg.
- `useOverviewAccounts` samler kontoopslagene på oversigten og prioriterer
  hovedkontoen. Samme konto som main og tracked indlæses én gang, og kontrollen af
  hovedkontoens PUUID bevares. Højst to kontoindlæsninger kører samtidigt ved indlæsning.
- Data ligger hos oversigten frem for inde i hvert filtreret kort. Sortering eller
  søgning starter derfor ikke nye netværkskald. Ved ændring af kontolisten/sessionen
  annulleres gamle opslag og der indlæses igen. Dette er komponentlokalt genbrug,
  ikke en global/persistent cache på tværs af navigation eller brugere.
- `StatisticsCards`, `ChampionPerformanceTable` og `WinrateDurationChart`
  præsenterer værdierne. Statistik beregnes stadig alene i backenden efter
  [fase 3's regler](phase-3-statistics.md); frontenden afrunder og sorterer blot.

SVG bruges til den lille graf, og CSS Modules til layout. Der er ikke tilføjet et
nyt diagrambibliotek eller andre dependencies. Intervaller uden kendt resultat
får intet punkt, og linjer forbinder kun sammenhængende kendte intervaller.
Den tilhørende datatabel giver præcise tal og et alternativ til grafen.

## Opdateringer og fejl

Når Refresh data lykkes, opdateres kontoindholdet, og det valgte statistiksample
genindlæses fra arkivet. På oversigten opdateres alle kort med samme kontonøgle.
Hvis kun statistikopslaget fejler, forbliver kontooplysningerne tilgængelige.
Retry statistics gentager kun statistikopslaget; det kalder ikke kontoens Riot-refresh.

Hvert fuldt nøgletal viser antallet af gyldige kampmålinger. Manglende målinger
vises som en streg, mens en gyldig nulværdi fortsat vises som nul. Tomme samples
har en forklaring, og små samples markeres. Arkivets størrelse og eventuel
samplebegrænsning vises, så tallene ikke fremstilles som hele spillerens sæson.

Statistikopslag er read-only og udløser ingen Riot-kald. Det eksisterende
`/account/find` kan fortsat importere en konto, der mangler i konto-cachen, som før
denne fase. Automatisk masseindsamling er ikke tilføjet.

## Kontrol og afgrænsning

Automatiske frontendtests dækker API-kontrakt og fejl, identitetskontrol,
deduplikering, samtidighedsgrænse, annullering, nulværdier, stabil sortering med
filtre samt den fælles statistikvisning, links, samples og grafens datatabel.

Browserkontrol på desktop og 390 px mobil er udført med en isoleret lokal
API-erstatning og syntetiske testdata: hovedkonto, offentlig konto, tracked account,
søgning/sortering, tomme samples, retry efter fejl, hurtige filterskift med et
forsinket svar, konto-refresh, champion-navigation og tastaturbetjening af datatabellen.
Den midlertidige browserfixture er fjernet og indgår ikke i build eller deployment.
Den lille fixture ved unittests importeres kun af tests.

```sh
cd Summonerfront
npm test
npm run lint
npm run build
```

Backendens 77 reproducerbare tests og Java 25-pakning er også kørt. Ingen test har
brugt produktionsdatabasen eller en Riot-nøgle. Kør backendpakken efter fase 3's vejledning.

Fase 4 ændrer intet databaseschema. Den forudsætter backend fra fase 2 og 3 med
fase 2-migreringen installeret. Ved senere deployment installeres dette fundament
før frontenden; der er ikke pushet eller udført serverinstallation i denne fase.

Expandable Match Cards følger i fase 5. Champion-sidernes aggregerede statistik,
automatiseret dataindsamling og Timeline er heller ikke en del af denne frontendfase.
