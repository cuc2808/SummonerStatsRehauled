# Fase 8: Filtre, sortering og Timeline

Fasen udvider statistikvisninger og matchkort. Arbejdet er lokalt; produktion og
produktionsdatabasen er ikke ændret.

## Filtrering og sortering

Den fælles filterformular tilbyder position, matchregion, patch, game mode og
UTC-datoer. Spillerstatistik og historik kan også vælge en champion fra kataloget.
Ved katalogfejl kan et katalog-ID indtastes. Champion-statistik er fortsat queue
420; championfilter anvendes ikke på sample-puljen, så pick-/ban-ratens nævner bevares.

- Spillerens queue og antal seneste kvalificerende kampe bevares.
- Champion-statistikkens sample limit bevares.
- Formularen sender først ved **Apply filters**; **Clear filters** nulstiller den.
- Fra-dato inkluderer midnat i UTC. Til-dato inkluderer hele den valgte UTC-dag
  ved at sende næste midnat som eksklusiv grænse.
- Frontenden kontrollerer svarets faktiske filtermetadata, også datoerne.
  Gamle requests annulleres, og tidligere filtersvar skjules straks ved skift.
- Historisk rank kan ikke udledes af vores data og tilbydes fortsat ikke.

`GET /api/account/{puuid}/matches?offset=0&limit=20&sort=newest` accepterer nu de
fælles filtre `queueId`, `region`, `patch`, `role`, `gameMode`, `champion`, `from`
og `to`. Ukendte/gentagne parametre og ugyldige værdier afvises med 400.
**Udeladt queue betyder alle arkiverede queues**, så det gamle endpoints standard
bevares. Historikken viser også remakes; statistikberegninger udelukker dem fortsat.

Sortering sker i databasen **før pagination**:

| Sort | Betydning |
|---|---|
| `newest` | Nyeste kamp først |
| `oldest` | Ældste kamp først |
| `duration` | Længste kamp først |
| `kills` | Flest kills for den undersøgte spiller først |

Dato og match-ID giver stabil rækkefølge ved ties; ukendte værdier placeres sidst.
Sorteringsudtryk vælges fra en whitelist, og filtre bindes som parametre.
Frontenden bevarer rækkefølgen ved fletning af sider. Ufuldstændige ældre previews
blandes kun ind ved standardvisningen uden filtre: manglende felter kan ikke
filtreres pålideligt.

Spillerens champion-tabel sorteres efter games, winrate, KDA eller navn på allerede
beregnede resultater. Det ændrer ikke sample-valget eller starter Riot-opslag.
Manglende numeriske værdier placeres sidst.

## Timeline

Matchkortets fjerde fane er **Timeline**. Piletaster, Home og End virker fortsat.
`GET /api/match/{matchId}/timeline?region=eun1` er offentligt som kampdetaljerne.
Match-ID og routing skal stemme. Kampen skal være arkiveret først; åbning af
kortet henter normalt detaljerne før Timeline kan vælges.

Match-V5 `/lol/match/v5/matches/{matchId}/timeline` benytter den eksisterende fælles
HTTP-klient, app-/metodebudgetter og Retry-After/cooldowns. Timeline har sit eget
normaliserede metodebudget. Se [Riots API-reference](https://developer.riotgames.com/apis#match-v5/GET_getTimeline).

Backenden validerer match-ID, deltagerroster, frame-rækkefølge og tidsstempler.
Beregnede værdier sendes i en særskilt præsentations-DTO:

- Gold difference: summen af blå spilleres `totalGold` minus røde spilleres sum.
- Experience difference: tilsvarende forskel i `xp`.
- Manglende/ugyldig deltagermåling gør holdets sum og forskellen ukendt i den
  frame. Der indsættes ikke et kunstigt nul.
- Team kills: kumulative PvP champion-kill-events frem til frame-tidspunktet.
  Environment executions tæller ikke som hold-kills.
- First blood: eksplicit first-blood-event, ellers tidligste registrerede PvP-kill.
  Hvis ingen findes, vises unavailable.
- Objectives: monster/subtype og bygning/tårntype/lane. En bygnings `teamId`
  betegner ejeren; dræberholdet udledes fra dræber, killerTeamId eller modstanderhold.
- Item purchases, sales og undo bevares separat, også ved samme tidsstempel.
  Listen er hændelser og ikke en beregnet endelig inventory.
- Skill-rækkefølge viser valgt spillers Q/W/E/R-opgraderinger. Evolve-events
  bevares i eventlisten, men tælles ikke som normale skill points.

Kun blå/rød holdstruktur understøttes. Andre holdstrukturer afvises tydeligt uden
et Riot-download. Manglende Timeline for ældre kampe og Riot-fejl vises med retry;
de øvrige faner forbliver tilgængelige.

## Interaktion og genbrug

Timeline hentes først ved åbning af fanen. Overview, Scoreboard og Performance
starter ingen Timeline-kald. Backend bruger 32 faste lock-stripes til at samle
samtidige misses i samme proces. Senere requests læser den gemte Timeline.

JSONB-tabellen `match_timeline` bevarer det fulde validerede Riot-svar, også ukendte
felter. Gemning er idempotent med match-ID som primærnøgle. Frontendens delte loader
cacher op til 16 afsluttede Timeline-svar i en historikvisning. Genåbning og
faneskift genbruger cache. Evicted data genlæses fra backend uden nyt Riot-kald.
Fejl caches ikke som succes. Browserrequests annulleres ved navigation væk;
et allerede startet backendkald kan stadig afslutte og gemme data.

Tidsvælgeren viser sidste faktiske frame på/inden det valgte tidspunkt. Den
interpolerer ikke måleværdier. Linjer forbinder kendte frame-samples, brydes ved
manglende målinger og suppleres af en tabel med præcise værdier. Det er holdsummer,
ikke en antaget lane-modstanders gold-/XP-forskel.

Eventlisten filtreres til kills, objectives samt valgt spillers items eller skills.
Den viser 50 events ad gangen med **Show more events**. Riot ID, champion, hold
og markering af den undersøgte spiller gør deltagere identificerbare. Ukendte
items vises med deres ID. Statistikkerne forbliver `LOCAL_ARCHIVE`, ikke globale
League of Legends-statistikker. Fase 7's collector henter ikke automatisk Timelines.

## Senere installation

Kør den additive `deployment/migrate-match-timeline.sql` efter fase 2's arkivmigration
og **før** backend fra denne fase installeres. Den opretter kun `match_timeline`
med foreign key til `match_record`. Tag og verificér en frisk backup efter den
eksisterende deploymentplan først. Eksisterende kamp- og brugerdata ændres ikke.

Installér backend før frontend. GitHub-workflowet tester de nye kontrakter og
reagerer også på Timeline-migrationen. Ingen filer er pushet til main i denne fase.
Der er ingen automatisk sletning/retention. Lazy indlæsning begrænser indsamlingen,
men fulde JSON-svar bruger yderligere lager. Større drift kræver lagerovervågning
og performance-målinger i næste fase. Primærnøglen dækker opslag på match-ID.

## Nødvendig kontrol

9 backendtests i `TimelineTest`, `MatchAnalysisTest` og `StatisticsFilterTest`:
gentagelig migration i isoleret PostgreSQL 16.2, genbrug, samtidige misses, fejl
uden fejlagtig lagring, adgangskontrol, nullable beregninger, first blood, undo
og filtrering/sortering før pagination.

19 frontendtests på de berørte API-klienter, statistikvisninger, historik og Timeline:
filtersvar/UTC-grænser, sortering, lazy loading, retry/cache, identitetsvalidering
og tilgængelig præsentation. Lint og production build er også kontrolleret.
Ingen live Riot-kald blev brugt i testene.

Browserkontrol med isolerede fixtures har verificeret faneskift, 429/retry,
genåbning, XP-valg, tidsvælger med tastatur, personlige eventfiltre, tomt resultat,
nulstilling og sortering. Ved 390 px var dokumentbredden 390 px uden vandret
side-overflow. Midlertidige browserfixtures er fjernet igen.
