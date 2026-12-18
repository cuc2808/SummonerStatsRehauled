# Fase 9: Samlet kontrol og deploymentklargøring

Status 18. december 2026: fase 2–9 er implementeret på den lokale branchstak.
Fase 9's automatiske regression, produktionsbuilds, migrationsprøve og lokale
Docker-smoketest er gennemført. Der er ikke pushet eller deployet noget i denne fase.

## Resultater og afgrænsning

| Kontrol | Resultat |
|---|---|
| Maven clean verify | 100 tests bestået, ingen fejl |
| Valgfri performance-test | Kørt særskilt; ellers én bevidst skipped test |
| Frontend | 47 tests bestået, lint og production build godkendt |
| Samlet migrationskæde | Kørt to gange på syntetiske legacy-data i PostgreSQL 16.2 |
| Databasebackup | Reel pg_dump/pg_restore til separat testdatabase med kontrol af data og gammelt schema |
| Produktions-jar | Entry point og nødvendige klasser verificeret; lokal config og udviklernes HTTP-filer udeladt |
| Dockerimages | Begge bygget som linux/amd64, uden push |
| Runtime | Den byggede Java-container starter med miljøkonfiguration og 256 MiB heap |
| HTTP via Nginx | API-routing, SPA deep links, auth, profil/tracking, fejl og tomme statistik-samples godkendt |
| Komprimering | Faktisk JS-response via proxy: 378.089 → 134.245 bytes med gzip |

Fire eksisterende tests, der foretager rigtige Riot-kald, er mærket `live-riot`
og udelades som standard. De afhænger af en gyldig nøgle, eksterne kvoter og
aktuelle kontooplysninger. De regnes ikke med som beståede. En komplet almindelig
`mvn verify` kører nu alle øvrige tests, også nye fremtidige testklasser; CI bruger
ikke længere en manuelt vedligeholdt liste af testklasser.

Der er ikke foretaget live Riot-opslag eller ændret produktionsdata. TLS/Certbot
og brugerflows på det rigtige domæne skal kontrolleres efter selve deploymenten.
Test af lokale images er ikke en garanti for serverens svartider eller Riot-nøglens gyldighed.

## Konkrete rettelser

- AccountController opretter først Riot-klienten, når den faktisk skal bruge den.
  Offentlige test-/valideringsroutes kan dermed testes uden en lokal API-nøgle.
  Rigtige opslag kræver stadig den eksisterende serverkonfiguration.
- Shade-buildet udelader projektets `config.properties` og `http/**` fra den
  publicerbare jar. `verify_backend_artifact.py` stopper CI, hvis lokal konfiguration
  alligevel findes i produktionsartefaktet. Der er ikke påvist en nøgle i ældre images.
- Ekstra staging-origins kan tilvælges præcist med `CORS_EXTRA_ORIGINS`. Standarddomænerne bevares, og wildcard, credentials og paths afvises. Teststacken bruger sin egen loopback-origin uden at ændre produktionens CORS-indstillinger.
- Frontend-CI kræver nu lint, test og build. Backend-CI kræver verify og artefaktkontrol.
- Backendimaget får en healthcheck på `/auth/test`, med plads til JVM-opstart.
- Frontend-Nginx komprimerer JavaScript, CSS, JSON og SVG og sender `Vary: Accept-Encoding`.
  Eksisterende immutable caching af hash-navngivne assets og no-cache HTML bevares.
- To additive databaseindeks reducerer arbejdet i statistikforespørgslerne.
  Beregningsregler, samples, tællinger og data ændres ikke.

## Performance: måling før og efter

Målt lokalt med samme Java/PostgreSQL-versioner og samme syntetiske datasæt:
5.000 kampe og 50.000 deltagerrækker. 5.000 er collectorens standardgrænse.
Hver variant får to opvarmningskørsler og syv målte kørsler. Tabellen viser median
for servicekald inklusive database, Hibernate og statistikberegning, uden HTTP/TLS.

| Arbejde | Før | Efter |
|---|---:|---:|
| Spillerstatistik, seneste 100 kampe | 31,67 ms | 18,91 ms |
| Champion-statistik, sample på 1.000 kampe | 70,27 ms | 53,05 ms |
| Repræsentativ sample-query, EXPLAIN ANALYZE | 18,71 ms | 2,61 ms |

`migrate-archive-performance.sql` tilføjer:

1. Et delvist indeks på queue, faldende kampdato og match-ID for kampe, som
   opfylder de eksisterende varigheds-/abortbetingelser. Det hjælper især queries
   uden patchfilter, hvor det gamle queue/patch/date-indeks ikke matcher sorteringen.
2. Et lille indeks på match-ID for deltagerrækker med early surrender, så
   udelukkelse af remakes ikke behøver læse hele deltagertabellen.

Indeksbetingelserne svarer til de eksisterende SQL-betingelser. Der er ingen
approximerede tællinger, cache med forældede sample-størrelser eller ekstra Riot-kald.
Indeksene koster lager og ekstra arbejde ved indsættelse; det er medregnet i
databasens lagergrænse. Migreringen har lock-timeout på 5 sekunder og samlet
statement-timeout på 120 sekunder og skal køres i deploymentvinduet.

Det syntetiske datasæt har gentagne spillere og høj komprimering og måler varm cache.
Det er ikke en belastningstest af Dropletten, samtidige brugere, store kolde
datamængder eller eksterne API-svartider. Større drift kræver nye målinger.
De rå målinger og query-planer findes i `phase-9-performance.json`.
Se også [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/16/using-explain.html).

## Reproducerbare kontroller

Brug Java 25 og en kørende Docker-daemon:

```sh
mvn --batch-mode clean verify
python3 deployment/verify_backend_artifact.py
cd Summonerfront
npm ci
npm run lint
npm test
npm run build
```

Valgfri måling fra projektroden, uafhængigt af live Riot:

```sh
mvn --batch-mode -Dtest=ArchivePerformanceTest -Dsummonerstats.performance=true test
```

Den skriver `target/archive-performance.json`; den bruger altid en midlertidig
PostgreSQL-container, aldrig den konfigurerede applikationsdatabase.
Live-testene må kun tilvælges bevidst med en passende nøgle, fx med
`-Dgroups=live-riot -Dtest.excludedGroups=`. De kører ikke automatisk i CI.

Byg og kontrollér de faktiske images lokalt fra projektroden:

```sh
docker build --platform linux/amd64 -t summonerstats-backend:phase9-local .
docker build --platform linux/amd64 -t summonerstats-frontend:phase9-local Summonerfront
python3 deployment/tests/smoke_images.py
```

Scriptet opretter selv midlertidige navngivne netværk og en database og rydder kun
egne testressourcer op. Backend/database er isoleret fra internettet. Nginx-proxyens
testport bindes kun til 127.0.0.1. Testen bruger de rigtige location-blokke fra
hostkonfigurationen, men udelader hostens TLS og det valgfrie headers-modul.
`--browser` holder efter en bestået prøve stacken åben i højst fem minutter og
udskriver den lokale adresse. Testkontoen er `phase9-smoke-user` med den syntetiske
testadgangskode `phase9-synthetic-password`; den findes kun i testcontaineren.
Ctrl-C rydder teststacken op.
Browserkontrol af den faktiske byggede frontend har desuden bekræftet login,
navigation til profilredigering, fejlfri gemning og bevarelse af ændringen efter refresh.
Teststacken vælger selv en ledig IPv4-loopback-port og tillader kun den konkrete
origin gennem sin egen `CORS_EXTRA_ORIGINS`; eksisterende lokale udviklingsservere berøres ikke.

## Produktionsstatus og rækkefølge ved deployment

En læsekontrol via SSH viste kørende database, backend, frontend og Watchtower,
cirka 11 GB ledig disk og ingen `match_record`, `match_timeline` eller
`collection_state`. Dette er en observation, ikke en låst servertilstand;
gentag kontrollen, når deploymenten faktisk startes.

Den konkrete deployment skal foretages som et separat, kontrolleret trin:

1. Stop Watchtower og bekræft stoppet status **før push til main**. Lad backend
   og PostgreSQL køre. Bevar den eksisterende Compose-fil, `.env`, datamappe og TLS.
2. Tag en frisk databasebackup og en kopi af de aktuelle Compose-/Nginx-filer.
   Gem de faktisk kørende backend-/frontendimages som rollback, frem for at
   stole på ældre, muligvis inkompatible backups eller et bevægeligt `latest`-tag.
3. Vælg ét release-commit. Kør CI og download migrationsfiler fra præcis dette
   commit. De gamle tracked-account/match-preview-migrationer skal allerede være
   gennemført eller kontrolleres særskilt; de er gentageligt testet.
4. Anvend de nye migrationer med `psql -v ON_ERROR_STOP=1`, i denne rækkefølge:
   `migrate-match-archive.sql`, `migrate-match-collection.sql`,
   `migrate-match-timeline.sql`, `migrate-archive-performance.sql`.
   Stop ved fejl; slet ikke databasen eller datavolumen.
5. Hold `COLLECTOR_ENABLED=false` under første deployment. Ingen første indlæsning
   af alle Timelines eller masseopslag er nødvendig. Champion-kataloget bevares.
6. Efter grønt CI: vælg backend og frontend med samme `sha-<release-commit>`-tags
   gennem de eksisterende Compose-imagevariabler. Kontrollér revision-labels.
   Start kun backend først med `up -d --no-deps summonerstats` og vent på health/JSON 200.
   Opdatér derefter kun frontend med `up -d --no-deps frontend`.
7. Kontrollér HTTPS-forside, direkte undersider og `/api/auth/test`. Kontrollér
   eksisterende login, profilændringer, main/tracked accounts samt ét kontrolleret
   opslag/refresh, matchkort, statistikfiltre og Timeline med en gyldig Riot-nøgle.
   Statistikarkivet starter tomt; legacy-previews er ikke automatisk fulde arkivkampe.
8. Bevar Watchtower stoppet og release-images fastlåst, indtil resultatet er
   godkendt. Vælg derefter bevidst, om automatiske latest-opdateringer skal genoptages.

Ved fejl: rul begge appimages tilbage til det kontrollerede, kompatible par og
bevar nye tabeller/indeks. Gendan ikke en gammel database oven i nye brugerændringer
automatisk. Brug aldrig `down -v`, ny datamappe eller database-reset som deploymenttrin.
Se den eksisterende [deploymentvejledning](README.md) for backup og imagevalg.
