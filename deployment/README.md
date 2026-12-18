# Deployment på summonerstats.com

Fase 2 tilføjer et permanent kamparkiv. Se [installation og test af kamparkivet](phase-2-match-archive.md)
før den pågældende backendversion publiceres; SQL-migreringen skal køres særskilt.
Fase 3 tilføjer [statistik-endpoints og dokumenterede beregningsregler](phase-3-statistics.md)
oven på kamparkivet uden yderligere schemaændringer.
Fase 4 tilføjer [fælles spillerstatistik og tracked-sortering i frontenden](phase-4-player-statistics.md).
Den kræver backend fra fase 2 og 3 installeret før den nye frontend.
Fase 5 tilføjer [expandable matchkort og to læse-endpoints](phase-5-match-cards.md).
Installér backenden før frontenden; der kræves ingen ny SQL-migration.
Fase 6 viser [champion-statistik, matchups og varighedsgraf](phase-6-champion-statistics.md)
med de eksisterende statistik-endpoints fra fase 3; der er ingen yderligere backendændring.
Fase 7 tilføjer [kontrolleret Riot-dataindsamling](phase-7-match-collection.md).
Den er deaktiveret som standard og kræver en separat, additiv migration før aktivering.
Fase 8 tilføjer [filtre, sortering og Timeline i matchkort](phase-8-filters-timeline.md).
Den kræver en additiv Timeline-migration og backendinstallation før den nye frontend.
Fase 9 dokumenterer [samlet kontrol, målte optimeringer og release-rækkefølge](phase-9-deployment-readiness.md).
Brug denne rækkefølge til næste release; nedenstående første-installationstrin er historisk kontekst.

Backend og frontend bygges i hvert sit GitHub-workflow. Pull requests bygger uden
at publicere. Push til `main` publicerer berørte images på Docker Hub med både
`latest` og `sha-<commit>`. Docker Hub-adgangen bruger de eksisterende GitHub-secrets
`DOCKERHUB_USERNAME` og `DOCKERHUB_TOKEN`.

Fremtidige ændringer kun under `Summonerfront/` bygger kun frontendimaget.
Watchtower henter de nye images med det eksisterende interval på 300 sekunder.
Den første serverinstallation og senere ændringer af Compose eller hostens Nginx
skal udføres separat. Et publiceret image alene installerer ikke serverfilerne.

## Serverens eksisterende opsætning

- Ubuntu, Nginx og Certbot på hosten; behold certifikater og fornyelse dér.
- Deploymentmappe: `/home/jetty/deployment`.
- Eksisterende Compose-services: `db`, `summonerstats`, `watchtower`.
- PostgreSQL 16.2 har bind mount `./data:/var/lib/postgresql/data` og ingen hostport.
- Backenden bruger port 7070; frontend tilføjes på `127.0.0.1:8081`.
- Brug `sudo docker compose`, fordi `jetty` ikke har adgang til Docker-socketen.

`docker-compose.override.yml` i denne mappe er et tillæg til den eksisterende
serverfil, ikke en erstatning. Den tilføjer frontend, giver mulighed for at vælge
rollback-images og lader Watchtower følge begge appcontainere. Databaseservicen,
datamappen, netværkene og `.env` bevares i den eksisterende Compose-fil.

## Før første publicering på main

Log ind via SSH eller DigitalOceans browserkonsol. Kør fra serverens deploymentmappe:

```sh
cd /home/jetty/deployment
sudo docker compose stop watchtower
sudo docker compose ps -a watchtower
```

Kontrollér, at den er stoppet, før `main` opdateres. Backend og database bliver
kørende. Bevar databasebackup og kopier af den gamle Nginx- og Compose-konfiguration.
En læsbar backupfortegnelse er ikke i sig selv en test af gendannelse.

Den nye backend kræver `DEPLOYED`, `DB_NAME`, `CONNECTION_STR`, `DB_USERNAME`,
`DB_PASSWORD`, `ISSUER`, `TOKEN_EXPIRE_TIME`, `SECRET_KEY` og `API_KEY` i miljøet.
Udskriv kun, om variablerne er sat; del ikke værdierne eller `.env`.
`API_KEY` er Riot-nøglen. Lokal udvikling kan stadig bruge `config.properties`.

Gem også det kørende backendimage inden opdateringen:

```sh
sudo docker tag "$(sudo docker inspect --format '{{.Image}}' summonerStats)" summonerstats-backend-before-frontend:local
sudo docker image save -o backups/backend-before-frontend.tar summonerstats-backend-before-frontend:local
sudo chmod 600 backups/backend-before-frontend.tar
```

## Installation efter grønne GitHub-builds

Kopiér filerne fra denne mappe til serverens `/home/jetty/deployment` med SSH/SCP
eller anden godkendt filoverførsel. Placér `docker-compose.override.yml` ved siden
af den eksisterende `docker-compose.yml`; Docker Compose indlæser tillægget
automatisk. Gem Nginx-kandidaten som `nginx-summonerstats.conf` i deploymentmappen.

```sh
sudo docker compose config --quiet
sudo docker compose config --services
sudo docker compose pull frontend summonerstats
sudo docker compose up -d --no-deps frontend
curl -i --max-time 10 http://127.0.0.1:8081/
curl -i --max-time 10 http://127.0.0.1:8081/profile
```

Begge adresser skal give HTML med status 200. Frontendcontainerens `/api/*`
returnerer bevidst 404; det er hostens Nginx, der skal sende API-kald til backenden.

Opdatér først backenden med en frisk databasebackup og Watchtower fortsat stoppet:

```sh
sudo docker compose up -d --no-deps summonerstats
sudo docker compose logs --tail=80 summonerstats
curl -i --max-time 10 http://127.0.0.1:7070/auth/test
```

Den nye backend bruger Hibernate `update`. Der er ingen `create` eller `create-drop`
i produktionsopstarten. Nye tabeller/kolonner til profil og splash-art tilføjes.
Kontrollér den virkelige databases skema og data før dette trin; den automatiske
test bruger et isoleret eksempel på det gamle skema, ikke en kopi af produktion.

Konvertér derefter eventuelle gamle sporede konti:

```sh
sudo docker compose exec -T db sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d summonerstats' < migrate-tracked-accounts.sql
```

Scriptet er transaktionelt, bevarer den gamle liste, bevarer rækkefølgen og kan
gentages. Brugere med en allerede udfyldt ny liste bliver ikke overskrevet.
Hvis en gammel konto mangler identitetsdata, stopper scriptet uden en delvis
konvertering. Afklar fejlen eller rul tilbage, før den nye frontend åbnes.

Opgradér også kamp-tabellens gamle primærnøgle, hvis den kun indeholder `matchid`:

```sh
sudo docker compose exec -T db sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d summonerstats' < migrate-match-preview-key.sql
```

Den nye model identificerer en kampvisning med `(matchid, puuid)`, så samme kamp
kan gemmes for flere spillere. Hibernate `update` ændrer ikke den gamle nøgle
automatisk. Scriptet bevarer alle rækker og kan gentages. Kør det mod den opdaterede
backend og med en frisk databasebackup. Manglende spiller-ID'er, uventede nøgler
eller referencer fra andre tabeller stopper migreringen. Der bruges ingen `CASCADE`.

Test primærnøglemigreringen lokalt med `python3 deployment/tests/test_match_preview_key.py`
fra repository-roden. Testen bruger en ny, midlertidig PostgreSQL 16.2-container med
kunstige data, reproducerer den gamle nøglefejl og kontrollerer databevarelse,
gentagen kørsel og afvisning af uventede forhold. Den kontakter ikke produktion.

Backenden opretter ikke længere en fast administratorkonto ved opstart. Eksisterende
brugere og roller bevares. Champion-kataloget opdateres heller ikke automatisk ved
genstart. Kør denne eksplicitte vedligeholdelseskommando på serveren for at indlæse
champions og skins første gang eller opdatere dem efter en patch:

```sh
sudo docker compose exec -T summonerstats java -cp /app.jar app.tools.RefreshChampionCatalog
```

Den kontakter kun Data Dragon og bruger ikke Riot API-nøglen. Nye data hentes før
databasetransaktionen, så en mislykket download bevarer det eksisterende katalog.
Det samme kan gøres med `POST /api/champion/update` som en eksisterende administrator.

Kontosøgningen bevarer 20 seneste kampe. Riot-klienten deler et budget pr. API-host,
lærer nøglens aktuelle grænser fra `X-App-Rate-Limit` og tæller serverens forbrug fra
`X-App-Rate-Limit-Count`. Før første svar anvendes forsigtige standardgrænser på
20 kald/sekund og 100 kald/120 sekunder. Korte bursts venter højst to sekunder pr.
kald; en længere ventetid returneres som 429 med `Retry-After`, som vises i frontenden.
Riots egne 429-svar og `Retry-After` respekteres fortsat, også ved metode-/servicegrænser.

Op til 64 komplette kampsvar genbruges i 30 minutter i backendens hukommelse.
Samtidige opslag af samme kamp deler én download, og fejl gemmes ikke. Data Dragon
har separat læsning og bruger ikke dette Riot-budget. Cache og budget starter på ny
ved en backendgenstart; Riots eksterne kvote nulstilles ikke af den grund.

## Skift domænets routing

Sammenlign Nginx-kandidaten med den aktive konfiguration, og behold en backup.
Kandidaten bygger på den konfiguration, der blev undersøgt på serveren.
Skriv gennem den eksisterende sites-enabled-sti, så et eventuelt symlink bevares:

```sh
sudo tee /etc/nginx/sites-enabled/summonerstats < nginx-summonerstats.conf > /dev/null
sudo nginx -t
```

Kun hvis kontrollen lykkes:

```sh
sudo systemctl reload nginx
curl -i --max-time 10 https://summonerstats.com/api/auth/test
curl -I --max-time 10 https://summonerstats.com/
curl -I --max-time 10 https://summonerstats.com/profile
```

API-testen skal give JSON og 200, de to frontendadresser HTML og 200.
Kontrollér login med en eksisterende bruger, profil, hovedkonto og sporede konti
i browseren. Kontrollér også, at en ugyldig API-adresse giver en backendfejl og
ikke frontendens HTML. Nginx skal fortsat håndtere HTTPS på port 443.

Efter godkendt funktionstest aktiveres automatiske appopdateringer igen:

```sh
sudo docker compose up -d --no-deps watchtower
sudo docker compose logs --tail=40 watchtower
```

Den nye kommando overvåger `summonerStats` og `summonerFrontend`. Den overvåger ikke
databaseservicen. Der er én container pr. app, så opdateringer kan give en kort pause.

## Rollback

Stop Watchtower. Ved Nginx-fejl gendannes den gemte konfiguration, hvorefter
`sudo nginx -t` skal lykkes, inden `sudo systemctl reload nginx` køres.
Genstart aldrig PostgreSQL med en tom datamappe, og brug ikke `down -v`, `prune`
eller en ny Compose-fil, der ændrer databasevolumen.

Vælg et rollback-image, der understøtter databasens aktuelle skema. Efter migreringen
af `matchpreview` skal backendens datamodel bruge både `matchid` og `puuid` som nøgle.
Det arkiverede image fra før frontenddeploymenten bruger kun `matchid` og bør derfor
ikke genindsættes efter denne migrering. Den sammensatte nøgle skal bevares, når
samme kamp er gemt for flere spillere.

Et kompatibelt publiceret image kan vælges uden at ændre databaseservicen. Erstat
pladsholderen med det kontrollerede commit for den ønskede version:

```sh
compatible_backend_image='cuc2808/summonerstats:sha-INDSAET_KOMPATIBELT_COMMIT'
sudo env SUMMONERSTATS_BACKEND_IMAGE="$compatible_backend_image" docker compose up -d --no-deps summonerstats
```

Gamle trackingværdier slettes ikke af migreringen.
Gendannelse af selve databasen er en separat beslutning, da den kan overskrive
ændringer foretaget efter backuppen.

For rollback til en senere publiceret version kan `SUMMONERSTATS_BACKEND_IMAGE`
eller `SUMMONERSTATS_FRONTEND_IMAGE` sættes til det ønskede `sha-<commit>`-image.
Hold Watchtower stoppet, indtil valget af version er afklaret.
