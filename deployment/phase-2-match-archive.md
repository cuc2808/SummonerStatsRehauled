# Fase 2: permanent kamparkiv

## Ansvar og dataflow

`RiotApiClient.getMatchFromId` går gennem én delt `MatchService`, både ved
kontoopdatering og ved offentlige opslag på en kamp. Flowet er:

1. Validér match-ID og platform/regional routing, før database eller Riot kontaktes.
2. Genbrug en afsluttet kamp fra den begrænsede hukommelsescache.
3. Ved cache-miss læses den komplette kamp fra PostgreSQL.
4. Kun hvis kampen mangler, kontaktes Riot gennem den eksisterende `APIReader`.
5. Validér svarets ID, platform, deltagerliste og grundlæggende kampstruktur.
6. Gem kamp, deltagere og bans i én transaktion, før resultatet caches.

Overlappende opslag i samme backend deler hentningen. PostgreSQLs transaktionslås
pr. match-ID sikrer én permanent version, også ved samtidige skrivninger fra flere
backendprocesser. Separate processer kan stadig nå at hente samme manglende kamp
fra Riot; de opretter ingen dubletter. Der indføres ingen distribueret jobkø.

Den komplette originale JSON gemmes som JSONB på `match_record`, inklusive felter,
som vores DTO'er endnu ikke modellerer. De almindelige statistikfelter projiceres
til `match_participant`, og bans til `match_ban`. Ukendte/manglende statistikfelter
bevares som SQL NULL, ikke nul. Der gemmes ingen opdigtede værdier. Det eksisterende
`MatchDTO` har fortsat primitive talfelter; kommende statistikberegninger skal bruge
de nullable databaseprojektioner og egne præsentations-DTO'er.

Afsluttede kampe ændres ikke ved gentagne opslag. Fejl fra Riot, ufuldstændige svar og
fejlede databasetransaktioner caches ikke som succes. Cacheobjekter kopieres til
kaldere, så mutable DTO'er ikke kan ændre andre forespørgslers data.

`AccountSnapshotDAO` beholder sit nuværende spillerudsnit. Dets erstatning af
`MatchPreview` sletter ikke arkivet. Deltagerne kræver ingen `AccountIdentity`-række;
derfor gemmes også spillere, som aldrig har brugt hjemmesiden, fra de kampe vi
allerede henter. Der startes ingen automatisk indsamling eller baggrundsimport.

## API

- Nyt offentligt endpoint: `GET /api/match/EUN1_123456?region=eun1`.
- Eksisterende offentligt `POST /api/match/find` bevares. JSON skal som minimum have
  `matchId` og `region`. Responsen er fortsat `MatchDTO`.
- Både platformværdier som `eun1` og routingværdier som `europe` accepteres.
- Ugyldigt ID eller forkert routing giver 400. Riot-fejl bevarer den eksisterende
  fejlhåndtering, herunder 429 med `Retry-After`.
- `TeamDTO.objectives` bruger nu `ObjectivesDTO`; runes findes i `ParticipantDTO.perks`.
- `MatchMapper` holder nu varighed (sekunder) og kamptidspunkt (millisekunder)
  i korrekt rækkefølge i begge preview-DTO-mappinger.

## Kontrolleret serverinstallation

Denne fil beskriver installationen; implementering og lokale tests installerer
ikke noget på produktionsserveren.

Før merge/publicering på `main` stoppes Watchtower under den kontrollerede rollout,
som beskrevet i deployment-README'en. Tag en frisk databasebackup og bevar det
kørende backendimage til rollback. Kontrollér først serverens faktiske schema.

Kopiér `migrate-match-archive.sql` fra den gennemgåede release til deploymentmappen.
Kør fra `/home/jetty/deployment`, efter backupkontrollen:

```sh
sudo docker compose exec -T db sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d summonerstats' < migrate-match-archive.sql
```

Migreringen tilføjer kun tabeller, indeks og foreign keys til arkivet. Den kan
gentages og ændrer ikke brugere, eksisterende konti eller `matchpreview`.
Den er testet både på en tom database og efter Hibernate `update`. Kør den før
den nye backend startes, så de eksplicitte constraints også er installeret.
Hibernate alene erstatter ikke dette installationsskridt.

Opdatér derefter kun backend-servicen med det valgte releaseimage, verificér
`/api/auth/test`, og slå en kendt kamp op to gange. Kontrollér én kamp-række og
det forventede deltagerantal. Genstart ikke PostgreSQL for denne ændring.
Ved rollback kan det tidligere backendimage bruges, mens de nye tabeller bevares;
de gamle funktioner afhænger ikke af dem. Genstart først Watchtower, når dets
`latest`-image svarer til den ønskede version, så rollback ikke overskrives.

Gamle previews indeholder ikke de manglende detaljer. De bliver derfor ikke
automatisk konverteret til komplette kampe. Kampdata tilføjes gradvist ved
almindelige konto- og kampopslag. Allerede udløbne Riot-data kan ikke genskabes.

## Test

Java 25 og lokal Docker er nødvendige. Alle databasetests bruger isoleret
PostgreSQL 16.2 gennem Testcontainers, aldrig den konfigurerede applikationsdatabase.
Kør den samme pakke som CI:

```sh
mvn --batch-mode -Dtest=UtilsTest,ExceptionHandlersTest,SecurityRoutesTest,SchemaUpgradeTest,MatchPreviewDAOTest,AccountSnapshotDAOTest,RiotRequestBudgetTest,MatchResponseCacheTest,ChampionCatalogTest,MatchRecordDAOTest,MatchServiceTest,MatchRoutesTest,MatchDownloadTest test
```

Testene dækker gentaget migration og bevaring af eksisterende brugerdata,
JSONB-rundtur, NULL-værdier, alle deltagere og bans, samtidige skrivninger,
transaktionsrollback, genbrug efter tab af hukommelsescache, mutable DTO'er,
delvise/forkerte Riot-svar, fejlede opslag, 400/404/429/timeout-fejl samt offentlige
routes gennem de rigtige security-hooks og fortsat beskyttelse af private routes.

De ældre `APIReaderTest` og enkelte `AccountRoutesTest` kalder rigtig Riot og er
ikke del af denne reproducerbare testpakke. De kræver en gyldig nøgle og er ikke
bevis på den lokale implementerings korrekthed alene.

Statistikberegninger, pagination, frontend-kampkort og Timeline hører til de næste
godkendte faser. Der beregnes endnu ingen champion-pickrate eller globale statistikker.
