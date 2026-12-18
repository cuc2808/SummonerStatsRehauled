# Champion abilities API

```http
GET https://summonerstats.com/api/champion/Ahri/abilities
```

This public endpoint returns `{ "championId": "Ahri", "abilities": [...] }`.
The array always contains five entries in `PASSIVE`, `Q`, `W`, `E`, `R` order.
Transform champions follow Data Dragon's four primary spell entries.

| Field | Meaning |
| --- | --- |
| `slot` | `PASSIVE`, `Q`, `W`, `E`, or `R` |
| `id` | Data Dragon spell ID, such as `AhriQ`; null for passive |
| `name` | Display name |
| `description` | Data Dragon description, which can contain HTML formatting |
| `tooltip` | Original tooltip; can contain unresolved `{{ variable }}` placeholders |
| `image.full` | Icon filename, for example `AhriQ.png` |
| `image.group` | `passive` or `spell` |
| `maxRank` | Number of ability ranks, or null if absent |
| `cooldown` | Base cooldown in seconds, ordered by rank |
| `cost` | Base resource cost, ordered by rank; zero costs are preserved |
| `range` | Base range values, ordered by rank |
| `resource` | Original resource text, which can also contain placeholders |

Missing numeric arrays are returned as `[]`, including for passive abilities.
The values are the static Data Dragon values; they are not computed for a player's
items, level, ability haste, or other in-game modifiers. Use `description` for a basic
ability description; `tooltip` and `resource` preserve the source placeholders.

Icon URL format, using the Data Dragon patch selected by the frontend:

```text
https://ddragon.leagueoflegends.com/cdn/{patch}/img/{image.group}/{image.full}
```

The original `GET /champion/{id}` response still includes its original `passive` and
`spells` fields. `GET /champion` stays a compact champion list.

## Storage and updates

Abilities are stored in the existing `Champion.detailsJson` database field together
with the rest of the Data Dragon champion document. The new endpoint projects that
stored data into typed DTOs; it never fetches abilities from Riot during a page request.
No schema migration or database reset is needed. Existing complete documents work immediately.

The catalog import validates all champions' passive and four spells before committing
the champions and skins together. Incomplete downloads retain the previous catalog.
Refresh older or missing champion documents with the existing maintenance command:

```sh
cd /home/jetty/deployment
sudo docker compose exec -T summonerstats java -Xmx192m -cp /app.jar app.tools.RefreshChampionCatalog
```

An unknown champion returns `404`. A champion whose stored abilities are missing or
invalid returns `503` with a message requesting a catalog refresh.

Source format: [Riot Data Dragon documentation](https://developer.riotgames.com/docs/lol#data-dragon).
