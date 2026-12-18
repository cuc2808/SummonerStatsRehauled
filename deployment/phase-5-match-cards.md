# Fase 5: expandable matchkort

`AccountPage` bruger nu `MatchHistory`, så hovedkonto, offentlige profiler og valgte
tracked accounts får samme kampkort. Der er ingen ny frontend-route for en kamp.
Klik på header/chevron åbner eller lukker kortet; kun ét kort er åbent ad gangen.
Fanerne Overview, Scoreboard og Performance ligger inde i kortet og understøtter
piletaster samt Home/End. Andre kort skubbes ned i normalt dokumentflow.

## Data og ansvar

- `GET /api/account/{puuid}/matches?offset=0&limit=20` læser kun arkivet. Det returnerer
  lukkede kort med den undersøgte spillers udstyr og metrics, ikke alle deltagere.
  Limit er 1–20 og offset 0–10000. `hasMore` findes ved at læse én ekstra række.
- `GET /api/match/{matchId}/details?region=eun1` returnerer en fælles præsentations-DTO
  til alle profiler. Backend genbruger den komplette gemte JSON. Mangler kampen,
  anvendes den eksisterende importer med cache/rate limits fra fase 2.
- `MatchAnalysisMapper` beregner KDA, CS/min, gold/min, damage/min, kill participation
  og team totals. Ukendte værdier forbliver null. De gamle MatchDTO-endpoints bevares.
- `MatchHistoryDAO` bruger parameterbinding og stabil sortering efter tidspunkt og
  match-ID. Der ændres ikke databaseschema, og historikvisning starter ingen backfill.
- Ældre `MatchPreview`-rækker bevares i historikken. Manglende oplysninger markeres
  med —/unavailable og udfyldes ved åbning, hvis Riot stadig kan levere kampen.

Komplette detaljer hentes først ved åbning. Frontendens lokale loader deler
overlappende opslag og genbruger afsluttede kampe ved lukning, genåbning og tabskift.
Fejl caches ikke som succes; en retry kan derfor lykkes senere. Forespørgsler
annulleres ved navigation væk. Cache genbruges ikke som en privat, persistent browsercache.

## Visning

Overview viser vinder, varighed, mode/queue, patch, tidspunkt, team kills/gold og
tilgængelige objectives. Scoreboard viser begge hold, fremhæver den undersøgte
spiller og linker navne/champions til eksisterende sider. Den brede tabel kan
scrolles vandret på mobil uden at udvide hele siden.

Performance tilbyder horisontale sammenligninger af damage, damage taken, gold,
kill participation, vision og CS. Frontenden skalerer kun bjælkernes bredde;
kampenes statistiske værdier kommer fra backenden.

Statiske items-, spells- og rune-kataloger hentes fra Data Dragon én gang pr.
kamp-patch og deles mellem kort. Det kræver ingen Riot-nøgle og tæller ikke som
Match-V5-opslag. Der gemmes højst fire patchkataloger i frontendens cache. Hvis en
patch/et ikon ikke er tilgængeligt, vises identifikatorer/placeholders; kampens
data fungerer stadig. Rune-shards uden ikonmetadata vises med deres ID.

## Nødvendig kontrol

Der er kørt tre målrettede backendtests med isoleret PostgreSQL for offentlig
adgang, beskyttede routes, cachegenbrug, nullable beregninger, runes, 429/Retry-After
og pagination/deduplikering. Fire frontendtests kontrollerer API-kontrakt,
lazy loading, delt cache, retry og lukkede kort. Der er ikke kørt hele den tidligere
backend-regression igen i denne fase.

```sh
mvn --batch-mode -Dtest=MatchAnalysisTest test
cd Summonerfront
node --test src/services/MatchApi.test.js src/pages/MatchHistory.test.js
npm run lint
npm run build
```

Kort browserkontrol med isolerede testkampe har verificeret ét åbent kort,
Overview/Scoreboard/Performance, den fremhævede spiller, retry efter 429,
genåbning uden nyt detailkald, tastatur, spillernavigation og mobilbredde 390 px.
Testfixtures til browseren er fjernet og indgår ikke i produktion.

Ved deployment kræves fundamentet fra fase 2–4 og fase 2-migreringen. Installér
backenden før frontenden, da der er nye læse-endpoints. Denne fase er kun gemt
lokalt; server og produktionsdatabase er ikke ændret. Timeline følger som særskilt,
senere udvidelse og hentes ikke af disse kort.
