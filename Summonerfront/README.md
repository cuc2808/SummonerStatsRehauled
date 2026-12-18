# React + Vite

## Champion statistics (phase 6)

Champion Details reads the archive statistics endpoint with position, match-region
and sample selectors. Shared cards and the duration chart show sample sizes and
the distinct pick/ban denominators. Matchups link to their champion pages and
require at least 20 known same-position results. See [phase 6 behavior and checks](../deployment/phase-6-champion-statistics.md).

## Expandable match history (phase 5)

Account pages share inline match cards with Overview, Scoreboard and Performance
tabs. Only one card opens at a time; full details load on demand and are reused
when reopening. See [data flow and targeted checks](../deployment/phase-5-match-cards.md).

## Player statistics (phase 4)

Main Account, public account search results and tracked-account detail links all
use `AccountPage` with the shared `PlayerStatistics` section. It reads phase 3's
`GET /api/account/{puuid}/statistics` and displays cards, champion performance and
win rate by duration. Queue and sample selectors choose Solo/Duo, Flex or ARAM and
20, 50 or 100 archived games. Season-ranked win rates remain separately labelled.

The overview shows four compact statistics for main/tracked accounts. Search,
platform filtering and stable statistic sorting operate on loaded results.
See [phase 4 behavior, architecture and tests](../deployment/phase-4-player-statistics.md).

## Champion pages

Champion cards link to `/champions/:championId`, for example `/champions/Ahri`.
The public profile combines stored champion details and abilities from
`GET /api/champion/{id}` and `GET /api/champion/{id}/abilities`.
It shows the champion's roles, ratings, abilities with rank values, base stats,
lore, gameplay tips, and a large skin preview with a horizontal thumbnail carousel.
Previous/next controls and keyboard navigation keep the selected thumbnail visible
without moving the page vertically. Descriptions are rendered as
text, with catalog formatting and entities converted to readable text.

Both endpoints use database data. A page refresh or direct link works through
the existing SPA fallback. Missing champions show an error with a link back to
the list; interrupted requests are cancelled when navigating away.

## Account refresh and branding

Account pages and the main/tracked account cards provide a Refresh data button.
It posts the account's game name, tagline and region to `/api/account/update` and
replaces the displayed data on success. Requests are disabled while updating;
existing data remains visible on failure, including Riot rate-limit wait messages.
The favicon uses the shield from the existing SummonerStats logo.

Tracked accounts filter immediately by player name, tagline, Riot ID and selected
region. Exact and prefix matches appear first, with the original saved order used
for ties. Clearing the filters restores the full saved list without modifying it.
The guest homepage provides a compact search form, visible registration action,
and an anchor to a dashboard preview below the search.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.


## Registrering

Start backend på `http://localhost:7070`, og start frontend med `npm run dev`.
Genstart frontend, hvis den allerede kørte, da proxyindstillingerne blev ændret.

Register sender kun `username` og `password`. Backend understøtter endnu ikke email.
Efter oprettelse vises en besked og et link til Login; registrering logger ikke automatisk ind.

Browseren kalder `/api/auth/register`. Vite videresender `/api/*` til backend på port 7070
og fjerner `/api`, så kaldet rammer `/auth/register`. Samme proxy bruges ved `npm run preview`.
Ved produktion skal webserveren tilsvarende videresende `/api/*` til backend.

Kør `npm test` for at kontrollere registreringskaldet med simulerede API-svar.
Testene opretter ingen brugere i databasen.


## Login

Login sender `username` og `password` til `/api/auth/login`, der videresendes til
backendens `/auth/login`. Ved succes gemmes JWT i den eksisterende `jwtToken`-nøgle
og brugeren sendes til My Profile. Password gemmes ikke i browserens lager.

Topmenuen viser Profile ved login. Sign out fjerner tokenet og sender brugeren til Login.
Ved genindlæsning gendannes visningsstatus fra tokenet, hvis det ikke er udløbet.
Backend står stadig for at validere tokenet ved beskyttede API-kald.


## Deployment på summonerstats.com

Frontenden bliver i `Summonerfront` i det fælles repository.
GitHub-workflowet `.github/workflows/frontend.yml` tester og bygger frontenden
og publicerer `cuc2808/summonerstats-frontend:latest` ved frontendændringer på
`main`. Pull requests bygger uden at publicere. Hvert publiceret image har også
et `sha-<commit>`-tag til rollback.

Frontendens Dockerfile bygger med Node og serverer `dist` med Nginx.
Node og Vites udviklingsserver bruges ikke som produktionsserver.
Frontendcontaineren lytter via `127.0.0.1:8081` på serveren. Hostens Nginx
håndterer HTTPS og sender `/api/*` til port 7070 med `/api` fjernet.
Øvrige adresser sendes til frontendcontaineren, der understøtter React-routing.

Alle backendkald bruger relative `/api`-adresser og følger derfor sidens domæne
og HTTP/HTTPS. Lokalt håndterer Vite allerede samme videresendelse.
`npm run preview` er kun til lokal kontrol af buildet.

Serverfiler og installationsrækkefølge findes i `../deployment/README.md`.
