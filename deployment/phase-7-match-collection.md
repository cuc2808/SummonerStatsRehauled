# Fase 7: Udvidet kampindsamling

Fasen implementerer den godkendte baggrundsindsamling. Den er **slået fra som
standard**; ingen produktionsændringer eller live Riot-kald er udført under testen.
Ingen nye frontendvisninger eller statistiske beregningsregler er tilføjet.

## Datakilder og afgrænsning

En enkelt scheduler i backenden kører små batches med fast pause mellem kørsler.
Første kørsel venter også et helt interval. Den skifter mellem:

1. League-V4: sider fra `entries/RANKED_SOLO_5x5/{tier}/{division}`. Regioner,
   tiers og division I–IV besøges på skift. Side og spillerposition huskes
   for hver kombination, med højst ti sider pr. gennemløb.
2. Deltagere fra eksisterende arkiverede Ranked Solo-kampe, med en separat
   spillerposition pr. platform. Der oprettes ingen websitebrugere.

Begge kilder leverer en PUUID til Match-V5. Der anmodes om højst fem kamp-id'er
fra de seneste syv dage ved spillerens opdagelsestidspunkt, kun queue 420.
Andre platformes kamp-id'er frasorteres; det håndterer bl.a. regionsoverførsler.
Det fulde JSON og statistikprojektionerne gemmes via det eksisterende kamparkiv.
Riot-data valideres før lagring: platform, queue, dato, eventuel patch og at
kildespilleren faktisk deltog. Ukendte JSON-felter bevares.

`match_id` forhindrer dobbeltlagring, også ved samtidige brugeropslag.
Gemte kampe downloades ikke igen. Et nyt kampdownload kan stadig falde sammen
med et brugeropslags første download; arkivets transaktion sikrer én databasepost.

## Prioritet, fejl og genstart

Indsamlingen benytter samme HTTP-klient, app-/metodebudgetter og host-cooldowns
som almindelige Riot-opslag. Den starter ikke et kald, mens et brugeropslag er
aktivt, eller i fem sekunder efter det sidste brugeropslag. Den reserverer højst
halvdelen af de observerede app-/metodegrænser og højst ti baggrundskald pr.
host pr. 120 sekunder. Baggrundsarbejde venter ikke på ledig kvote: det afgiver
plads og forsøger igen ved næste planlagte batch. Grænser læres fra Riots headers;
der bruges konservative standardgrænser indtil da.

Et allerede startet baggrundskald kan ikke annulleres til fordel for et nyt
brugeropslag. Almindelige opslag kan fortsat få 429 fra Riot, fx hvis samme nøgle
også anvendes uden for denne proces. Det er derfor ikke en garanti om nul påvirkning.

429 stopper batchen og gemmer `Retry-After` som tidligste næste forsøg. Andre
Riot-/netværksfejl giver fem minutters pause uden øjeblikkelige retries. 404 og
ugyldige kampdokumenter springes over. En afvist servernøgle kræver fortsat, at
operatøren retter nøglen. Fremdrift, ventende id'er og cooldown gemmes som JSONB
i `collection_state`. En genstart genoptager arbejdet; ændrede kildefiltre nulstiller
cursorer og ventende arbejde, men bevarer en igangværende cooldown.

Et kamp-id fjernes først fra køen efter lagring og provenance. Stop mellem disse
trin medfører højst en gentagen kontrol af det samme kamp-id. Metadataindsættelser
er idempotente. Der køres kun én batch ad gangen i processen. **Aktivér kun én
collectorproces pr. database**; distribueret jobkoordinering er ikke implementeret.

## Rank og sampling bias

`collection_match_source` gemmer første opdagelseskilde, kildespillerens PUUID,
platform samt eventuel League-tier/division og observationstidspunkt. Det er en
dateret observation af **kildespilleren**, ikke historisk rank på kamptidspunktet
og ikke de øvrige spilleres rank. Deltagerbaserede fund har ingen rankobservation.
Tabellen er provenance, ikke en ny rankdimension i statistik-API'et.

Udvalget er ikke tilfældigt eller globalt repræsentativt: de første League-sider,
kun udvalgte regioner/ranks, aktive spilleres seneste fem kampe og deltagerkæder
giver bias. Rotation begrænser skævheder uden at fjerne dem. Statistikkerne
forbliver mærket `LOCAL_ARCHIVE`, med faktiske sample sizes og eksisterende
databegrænsninger. Rankfiltrering forbliver utilgængelig. Andre queues end 420
og Timeline ligger uden for denne fase.

## Indstillinger

Alle indstillinger læses fra backendens miljø ved opstart. Forkerte værdier eller
manglende checkpointtabel deaktiverer indsamling og logger en kort besked;
webappen fortsætter. Ingen offentlig endpoint kan starte masseindsamling.

| Variabel | Standard | Tilladt |
|---|---|---|
| `COLLECTOR_ENABLED` | `false` | `true` / `false` |
| `COLLECTOR_PLATFORMS` | `EUN1,EUW1` | understøttede platformkoder, kommasepareret |
| `COLLECTOR_TIERS` | `SILVER,GOLD,PLATINUM` | IRON–DIAMOND, kommasepareret |
| `COLLECTOR_REQUESTS` | 8 | 1–10 forsøg pr. batch |
| `COLLECTOR_MATCHES` | 3 | 1–5 nye kampe pr. batch |
| `COLLECTOR_SECONDS` | 45 | 1–60 sekunder |
| `COLLECTOR_INTERVAL_SECONDS` | 300 | 120–86400 sekunder mellem batches |
| `COLLECTOR_LOOKBACK_DAYS` | 7 | 1–30 dage |
| `COLLECTOR_PATCH` | tom | valgfri major.minor, fx `16.24` |
| `COLLECTOR_ARCHIVE_LIMIT` | 5000 | 1–100000 samlede arkivkampe |
| `COLLECTOR_DATABASE_BYTES` | 1073741824 | mindst 1048576 bytes |

Tidsgrænsen kontrolleres før næste trin; et igangværende HTTP-kald kan afsluttes
efter grænsen, med den eksisterende timeout på 15 sekunder. Patch kontrolleres
efter download, da Match-V5-listen ikke har patchfilter. Frasorterede svar bruger
derfor stadig kaldbudgettet.

Lagergrænser kontrolleres før batcharbejde og før nye kampindsættelser. Det er
bløde stopgrænser: sidste kamp, normal brugertrafik, WAL og PostgreSQL-overhead
kan øge forbruget yderligere. Almindelige brugeropslags lagring stopper ikke ved
collectorgrænsen. Der slettes aldrig automatisk data. Databasegrænsen måler
`pg_database_size`, ikke fri diskplads på hosten eller Docker-/applikationslogs.

Fortsat større datamængder kræver målinger af indekser, databaseplads og eksisterende
statistikqueries; grænserne er valgt til studieprojektets lille server, ikke som
et løfte om stor skala.

## Senere installation og drift

1. Installér og kontrollér først kamparkivet fra fase 2 efter dets deploymentplan.
2. Tag og verificér en frisk databasebackup. Anvend derefter
   `deployment/migrate-match-collection.sql` med `psql -v ON_ERROR_STOP=1`.
   Migreringen tilføjer kun to tabeller; den kan køres igen. Brugerdata og kampe bevares.
3. Deploy backend med `COLLECTOR_ENABLED=false` og kontrollér almindelige brugeropslag.
4. Vælg et lille udsnit og en passende API-nøgle. Sæt ønskede variabler i serverens
   eksisterende backend-`.env`, fx `COLLECTOR_ENABLED=true`, og genskab kun
   backendservicen med Compose. En almindelig containerrestart genindlæser ikke `.env`.
   Fra serverens deploymentmappe er kommandoen:
   `sudo docker compose up -d --no-deps --force-recreate summonerstats`.
5. Se status med følgende læseforespørgsel i databasen:

```sql
SELECT updated_at, progress->>'status' AS status,
       progress->>'archived' AS collected,
       progress->>'cooldownUntil' AS cooldown_until_epoch_ms
FROM collection_state WHERE id = 1;

SELECT source, platform, observed_tier, count(*)
FROM collection_match_source GROUP BY source, platform, observed_tier;
```

Slå fra ved at sætte `COLLECTOR_ENABLED=false` og genskabe kun backendservicen.
Checkpoint og kampe bevares til en senere aktivering. Ingen SQL-rollback er nødvendig.

Riot-nøglen forbliver i backendens miljø. Før aktivering skal nøgle og produkt
passe til Riots [Developer Portal](https://developer.riotgames.com/docs/portal#rate-limiting)
og [General Policies](https://developer.riotgames.com/policies/general).
Udviklingsnøgler udløber efter 24 timer; et offentligt produkt skal have en
passende produktregistrering/nøgle. Koden omgår ikke kvoter eller nøglekrav.

## Nødvendig validering

Målrettede tests uden live Riot dækker batch-/kvotegrænser, prioritet, genoptagelse,
dubletter, filtrering, cooldown og kilde-rotation. PostgreSQL 16.2-testcontaineren
kontrollerer gentagelig migration, checkpoint roundtrip, provenance og bevarelse
af arkivdata. Den eksisterende HTTP-fejltest køres også, fordi transporten ændres.
Frontend og de allerede testede statistikberegninger ændres ikke i denne fase.
