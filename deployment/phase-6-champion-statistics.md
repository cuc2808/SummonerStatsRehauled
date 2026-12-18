# Fase 6: champion-statistik, matchups og kamplængde

Champion Details har en selvstændig sektion og et ankerlink til Match statistics.
Sektionen læser det eksisterende offentlige `GET /api/champion/{id}/statistics`
fra fase 3. Ingen backendberegninger, databaseændringer eller dataindsamling er tilføjet.

Der vises games played, winrate, pickrate, banrate, KDA, CS/min, gold/min, damage/min
og kill participation. Samplet kommer fra alle deltagere i vores indsamlede kampe;
det præsenteres ikke som globale League of Legends-statistikker. Queue er Ranked
Solo/Duo (420), som backenden understøtter til champion-statistik. Position,
kampplatform og samplegrænse 100/500/1000 kan vælges. Alle arkiverede patches indgår.

## Genbrug og ansvar

- `StatisticsCards` deles fortsat med spillerstatistik. To ekstra kort viser
  pick-/banrate med deres faktiske nævnere: alle samplekampe henholdsvis kampe med
  kendte bans. Ukendte værdier vises som —, gyldige nulværdier som nul.
- `ChampionMatchups` viser Strong Against og Weak Against med navn, ikon, winrate
  og kampantal. Winrate angår den undersøgte champion mod den viste modstander.
  Samme-position-reglen, minimum 20 kendte resultater og udvælgelsen beregnes i
  backenden efter [fase 3's regler](phase-3-statistics.md).
- `WinrateDurationChart` genbruges fra spillerprofilerne med de samme intervaller,
  målepunkter og tastaturtilgængelige datatabel. Tomme intervaller bliver ikke til
  falske 0 %-punkter.
- `ChampionStatisticsApi` validerer champion-ID, filtre, nævnere, metrics og
  matchup-samples. De fælles valideringer for summary og varighed genbruges fra
  statistikklienten. Alle beregninger er fortsat placeret i backenden.

Statistikken har sit eget loading/error/empty state. En fejl skjuler ikke abilities,
base stats, lore eller skins. Gamle requests annulleres ved filterskift/navigation,
og svar fra et tidligere filter bliver ikke vist under et nyt valg. Retry gentager
kun statistikopslaget. Ved navigation til en anden champion nulstilles filtrene.

## Nødvendige kontroller

Der er kørt 13 udvalgte frontendtests: de tre nye tests af API-kontrakt og visning
samt nært beslægtede tests af champion-siden, spillerstatistik og fælles klient.
De dækker blandt andet nævnere, forkerte identiteter/filtre, små samples, tomme
data, proxyfejl og links til champion-sider.

```sh
cd Summonerfront
node --test src/services/ChampionStatisticsApi.test.js src/pages/ChampionStatistics.test.js src/pages/ChampionDetail.test.js src/pages/PlayerStatistics.test.js src/services/StatisticsApi.test.js
npm run lint
npm run build
```

En kort isoleret browserkontrol med syntetiske testdata har verificeret retry,
hurtige filterskift med et forsinket svar, tomme samples, matchup-navigation samt
desktop og mobil (390 px uden vandret overflow). Den midlertidige browserfixture
er fjernet. Ingen test har kontaktet Riot eller produktionsdatabasen.

Ingen backendtests er genkørt, da backenden er uændret. De eksisterende
aggregations- og matchup-tests er dokumenteret i fase 3. Deployment kræver dens
backend og fase 2's installerede kamparkiv. Denne fase er ikke pushet eller
installeret på serveren. Automatisk dataindsamling er fortsat en separat fase,
der kræver godkendelse før implementering.
