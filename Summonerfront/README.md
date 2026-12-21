# SummonerStats frontend

React-frontenden til SummonerStats. Koden bruger React, React Router og Vite.
Denne guide beskriver strukturen og viser, hvor du kan begynde din eksamensforberedelse.

## Kør projektet

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run format
npm run format:check
```

Den lokale backend skal køre på port 7070. Vite videresender `/api/account/find`
til backendens `/account/find`. I produktion håndterer Nginx den samme opdeling.
Riot API-nøglen ligger i backenden.

## Find rundt

| Mappe/fil         | Ansvar                                                            |
| ----------------- | ----------------------------------------------------------------- |
| `src/main.jsx`    | Starter React og indlæser globale styles.                         |
| `src/App.jsx`     | Forbinder URL-adresser med sider gennem React Router.             |
| `src/pages/`      | Sider, der samler komponenter og data til en route.               |
| `src/components/` | UI-komponenter opdelt efter område.                               |
| `src/hooks/`      | React-logik med state, effects og oprydning.                      |
| `src/context/`    | Loginstatus, profil og splash-præference, som deles mellem sider. |
| `src/api/`        | HTTP-kald, svarvalidering og API-fejl.                            |
| `src/utils/`      | Formatering, filtrering, sortering og hjælpefunktioner.           |
| `src/config/`     | Navigation og indhold til kommende sider.                         |
| `src/styles/`     | CSS Modules samt fælles tema og layout.                           |
| `src/fixtures/`   | Kunstige data, som kun bruges af tests.                           |

Komponenterne er grupperet i `accounts`, `admin`, `champions`, `common`, `layout`,
`matches`, `profile` og `statistics`. Komponenter har PascalCase-navne og `.jsx`;
hooks hedder `use...`, og almindelige JS-funktioner har camelCase-navne.
Tests ligger ved den side eller funktion, de tester, og hedder `*.test.js`.
Prettier holder formateringen ens. `npm run format` retter den, mens `format:check`
kun kontrollerer. CI kører formatkontrol, lint, tests og produktionsbuild.

## Læs et brugerflow fra start til slut

### Login og profil

1. `pages/Login.jsx` og `Register.jsx` sender formularen til `api/authApi.js`.
2. Svarets access-token gemmes i localStorage gennem `utils/userSession.js`.
3. `hooks/useSession.js` gendanner og fornyer sessionen gennem backendens HttpOnly-cookie.
4. `context/ProfileProvider.jsx` henter profil og splash-præference og deler dem gennem `ProfileContext`.

Browserens læsning af tokenets udløbstid er kun en hjælp til UI'et. Den beviser ikke,
at et token er gyldigt. Adgang og roller kontrolleres af backenden.

### Kontosøgning og brugeroversigt

1. `AccountSearch` validerer `navn#tag` og navigerer til kontorouten.
2. `AccountPage` læser routeparametre og sender dem til `AccountOverview`.
3. `useAccount` henter kontoen gennem `api/accountApi.js`.
4. `AccountOverview` viser profil, ranked-resultater, `PlayerStatistics` og `MatchHistory`.

`UserOverview` er sammensat af `ProfileSummaryCard`, `MainAccountSection` og
`TrackedAccounts`. `useOverviewAccounts` henter deres data gennem `api/overviewApi.js`
med højst to samtidige kontoopslag. Kontodata bevares, selv hvis statistikdelen fejler.
Søgning og sortering af sporede konti sker lokalt gennem `utils/trackedAccounts.js`.

### Kampkort og Timeline

`MatchHistory` styrer listen, filtre og paginering. `MatchCard` viser en enkelt kamp.
Detaljer hentes først, når kortet åbnes. `MatchDetails` vælger mellem `MatchOverview`,
`MatchScoreboard`, `MatchPerformance` og `MatchTimeline`.

`MatchTimeline` henter data; `MatchTimelineView` viser kontroller og events;
`TimelineChart` tegner grafen. Eventtekster ligger i `utils/timelinePresentation.js`.
`utils/matchLoader.js` deler samtidige forespørgsler og genbruger færdige svar.
En fejl kan prøves igen. Arena viser ikke en blå/rød Timeline.

### Champions

`Champions` henter kataloget og filtrerer det med lokal state. `ChampionCard` henter
abilities ved hover eller tastaturfokus. `ChampionDetail` henter den valgte champion
og sender data til `ChampionProfile`, som bruger `AbilityDetails`, `SkinSlider`
og `ChampionStatistics`. HTML-lignende championtekster vises som tekst, ikke fri HTML.

### Administration

`Admin` kontrollerer sessionen i backend-API'et, før brugerlisten indlæses.
`AdminUsersTable` viser brugerne; `DeleteUserConfirmation` viser bekræftelsen.
Backenden genkontrollerer den aktuelle ADMIN-rolle og beskytter mod sletning af
egen konto og sidste administrator. Skjulte knapper er ikke adgangskontrol.

## Det vigtige at kunne forklare

- Hvad er forskellen på props, lokal state og context?
- Hvilken komponent ejer en værdi, og hvem får den som prop?
- Hvorfor starter HTTP-kald i en effect eller en event-handler?
- Hvad gør dependency-listen og cleanup-funktionen i en effect?
- Hvordan vises loading, tomme resultater og fejl?
- Hvordan undgår vi at vise et gammelt svar efter skift af spiller eller filter?
- Hvorfor kontrolleres login og adminadgang i backenden?
- Hvor beregnes statistik, og hvorfor viser vi sample-størrelse og manglende data?

Start med `pages/UserOverview.jsx`, `hooks/useAccount.js` og
`components/matches/MatchDetails.jsx`. De viser komponentopdeling, datahentning
og sammensætning af UI med almindelige React-komponenter og hooks.

## Afgrænsning

Arkivstatistik beregnes af backenden ud fra de gemte kampe, ikke nødvendigvis hele
Riot-kontoens historik. Ranked-sæsonresultater og arkivstatistik vises derfor hver for sig.
Manglende målinger vises som utilgængelige frem for opdigtede nuller.

Nogle sider er bevidste coming-soon-sider. Deres tekster ligger i
`config/comingSoonPages.js`; de er ikke færdige features. Pladsholderkortet for en
manglende hovedkonto er også UI, ikke rigtige spillerdata.

Historikken bag de større features og backendens deployment findes under repositoryets
`deployment/`. Denne README beskriver frontendens nuværende struktur.
