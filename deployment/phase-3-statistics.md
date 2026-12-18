# Fase 3: statistik fra kamparkivet

Denne fase tilføjer backendberegninger og offentlige læse-endpoints. Den kræver
fase 2's kamparkiv og SQL-migration. Den tilføjer ingen tabeller, starter ingen
dataindsamling og foretager ingen Riot-kald. Frontendvisningerne følger i næste fase.

## Endpoints

```text
GET /api/account/{puuid}/statistics
GET /api/champion/{id}/statistics
```

`id` er katalog-ID som `Ahri`, ikke tallet 103. En ukendt champion giver 404.
En syntaktisk gyldig PUUID uden arkiverede kampe giver 200 med tomt datagrundlag;
der forsøges ikke et Riot-opslag for at afgøre, om spilleren eksisterer.
Eksisterende konto-, champion- og ranked-responser ændres ikke.

Begge endpoints er offentlige og bruger samme security-hooks som resten af appen.
Private profiler og brugerens liste over tracked accounts kræver fortsat login.

## Filtre og sample

Alle filtre kombineres, før de nyeste N kampe udvælges. Samme filtrerede og
begrænsede sample bruges til alle tal, championfordelinger og varighedsintervaller.

| Parameter | Betydning |
|---|---|
| `queueId` | Default 420. Spillerstatistik kan vælge andre positive queue-ID'er. Champion-statistik understøtter foreløbig kun 420 (Ranked Solo/Duo). |
| `region` | Kampens platform, fx `eun1` eller `euw1`. Ikke spillerens nuværende region eller et cluster som `europe`. |
| `patch` | Præcis major.minor, fx `16.24`. |
| `role` | `TOP`, `JUNGLE`, `MIDDLE`, `BOTTOM` eller `UTILITY`. Filtrerer den undersøgte deltagers position. |
| `gameMode` | Gemte game-mode værdier, fx `CLASSIC` eller `ARAM`. Skal passe til den valgte queue for at give et sample. |
| `champion` | Kun spillerstatistik: katalog-ID som `Ahri`. |
| `from` | Inklusivt kamptidspunkt som ISO-8601 instant, fx `2025-12-01T00:00:00Z`. |
| `to` | Eksklusivt kamptidspunkt som ISO-8601 instant. |
| `limit` | Nyeste antal kvalificerede arkivkampe. Spillere: default 20, maks. 100. Champions: default/maks. 1000. |

Ukendte, tomme eller gentagne parametre giver 400. Rank understøttes ikke, da
vi ikke har pålidelige rankobservationer fra kampens tidspunkt. En tom kombination
af gyldige filtre er et tomt sample, ikke en fejlsituation.

Samplet har `scope: LOCAL_ARCHIVE`, de normaliserede filtre, `availableGames`
(alle kvalificerede arkivkampe før limit), `gamesUsed`, `truncated` og `lowSample`.
`lowSample` er true ved færre end 20 relevante deltager-kampe for spilleren/championen.
For champion-statistik er `gamesUsed` hele samplet til pick-/banrate, også kampe hvor
championen ikke blev spillet. `statistics.gamesPlayed` angiver championens deltagelser.
I understøttet ranked draft svarer en deltagelse til en kamp med den champion.
Dette er statistik over vores arkiv, ikke globale LoL-tal eller en komplet sæson.
Kun et nyt Riot-opslag/opdatering i de eksisterende funktioner kan udvide arkivet.

## Beregninger

`StatisticsDAO` henter et begrænset, konsistent databasesnapshot med metadata,
deltagere, bans og små katalogreferencer. Hele kamp-JSON'en sendes ikke til Java
for at beregne statistik. PostgreSQL læser JSONB-felter til bans-dækning og afbrudte kampe.
Alle brugerparametre bindes; SQL-fragmenter kommer alene fra koden.

Der anvendes en read-only repeatable-read transaktion, så count, udvalgte kampe
og deltagere beskriver det samme snapshot ved samtidige imports. Det er et fast
antal forespørgsler pr. opslag, ikke en forespørgsel pr. kamp. Der er endnu ingen
statistikcache, så nyindlæste kampe bliver synlige ved næste læsning.

`StatisticsCalculator` er ren Java uden HTTP eller databaseansvar. Beregningerne er:

- Winrate: wins / antal kendte resultater × 100.
- KDA pr. kamp: (kills + assists) / max(1, deaths).
- CS/min pr. kamp: (lane minions + neutral minions) / kampens minutter.
- Gold/min og damage/min pr. kamp: den pågældende værdi / kampens minutter.
- Kill participation pr. kamp: (kills + assists) / holdets samlede kills × 100.

KDA og per-minute-værdier er aritmetiske gennemsnit af de gyldige kampværdier.
En 10-minutters og en 40-minutters kamp vægtes derfor ens. Der tages ikke et forhold
mellem summer på tværs af kampe. Tal sendes uden præsentationsafrunding.

Manglende eller negative målinger udelades for det berørte nøgletal. Ved nul
team kills, ukendt killtal hos blot én holdkammerat eller inkonsistent deltagelse
over 100 % er kill participation ukendt. `metricSamples` giver hvert nøgletals
faktiske antal gyldige målinger. Ingen gyldige målinger giver JSON null; en gyldig
måling på nul forbliver nul. `gamesPlayed` tæller også deltagelser med ukendt resultat,
mens winrate kun bruger kendte resultater. SQL NULL bliver dermed ikke skjult som 0.

Fælles sample-regel: kampe på højst fem minutter, kampe med et early-surrender-flag
hos en deltager og kampe markeret Abort/Aborted udelades. Femminuttersgrænsen er
vores konservative regel mod remakes, ikke en påstand om en universel Riot-regel;
den kan også udelukke usædvanligt korte, legitime kampe. Samme regel gælder alle tal.

## Champion-statistik og nævnere

Pickrate tæller unikke match-ID'er med den valgte champion i den valgte position
divideret med alle relevante samplekampe. Samplet begrænses ikke til kampe med den
champion. Ved positionsfilter kræves en kendt deltagerposition i kampgrundlaget.

Banrate bruger kun samplekampe, hvor alle holds bans er til stede som ikke-tomme
arrays. Et eksplicit `championId=-1` er en kendt no-ban. En manglende eller tom
bans-array giver ukendt dækning. Samme champion banned af begge hold tæller kun én
gang. Svaret indeholder både `gamesWithBans` og `bannedGames`, så nævneren er synlig.
Ingen relevante kampe giver null pickrate; ingen kampe med kendte bans giver null banrate.

Matchups kræver én kendt modstander på det andet hold i samme `teamPosition` og én
spiller i positionen på eget hold. Ukendt eller tvetydig position udelades. Mindst
20 kendte resultater mod samme champion kræves, før et matchup fremhæves.
Strong Against viser op til fem observerede winrates over 50 %, Weak Against op
til fem under 50 %. Lige 50 % fremhæves ikke. Tallet beskriver det observerede
sample; det er ikke bevis for årsagssammenhæng eller et repræsentativt globalt matchup.

Winrate by Duration returneres som intervaller [0,20), [20,25), [25,30), [30,35),
[35,40), [40,∞) minutter med gamesPlayed, wins, resultSamples og winRate.
Tomt interval giver null winrate, og slutgrænsen er eksklusiv.

## Test og drift

De nye tests dækker rene beregninger, filtre, PostgreSQL-udvælgelse, JSONB-bans,
region transfers, grænsetidspunkter, remakes, dubletter, samplebegrænsninger,
matchups med små/tvetydige samples, tomme arkiver og offentlige HTTP-responser
gennem appens security-hooks. De kalder aldrig Riot eller produktionsdatabasen.

Kør hele den reproducerbare backendpakke som CI:

```sh
mvn --batch-mode -Dtest=UtilsTest,ExceptionHandlersTest,SecurityRoutesTest,SchemaUpgradeTest,MatchPreviewDAOTest,AccountSnapshotDAOTest,RiotRequestBudgetTest,MatchResponseCacheTest,ChampionCatalogTest,MatchRecordDAOTest,MatchServiceTest,MatchRoutesTest,MatchDownloadTest,StatisticsCalculatorTest,StatisticsFilterTest,StatisticsDAOTest,StatisticsServiceTest,StatisticsRoutesTest package
```

Ældre tests, der kræver en rigtig Riot-nøgle, er fortsat uden for denne pakke.
Før deployment skal fase 2's SQL-migration installeres efter dens vejledning.
Fase 3 kræver derefter kun det nye backendimage, ingen schemaændring.
Der udføres ingen automatisk serverinstallation fra disse lokale tests.

Ved senere stor dataindsamling skal count-forespørgsler og indeks måles med realistiske
datamængder. Samplegrænsen begrænser Java-hukommelse og returneret datamængde, men
garanterer ikke konstant tid for SQL-count på et voksende arkiv. Det hører sammen
med den særskilt godkendte indsamling/performancefase.
