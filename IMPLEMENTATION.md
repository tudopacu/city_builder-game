# Architecture

The game is a Phaser 3 client of `city_builder-api`. The server owns all game state and
decides every action. The client shows that state, predicts the server's answer so it can
explain a refusal before sending a request, and sends the player's actions.

## Contexts

Code is grouped by game concept in `src/contexts/`:

| Context | What it covers |
|---|---|
| `worldMap` | Continents, historic regions, unlocks and village markers. The game's first page. |
| `villageMap` | A village's terrain: loading the map and drawing its tiles. |
| `construction` | Building types, footprints, placement rules, placing, removing, clicking buildings. |
| `production` | Recipes, production jobs, when a job is ready, starting and collecting. |
| `storage` | Items, stock and free storage capacity, what a building costs. |
| `population` | Housing and the population balance (unknown never blocks: the server decides). |
| `roads` | Roads of a village. Loaded, not drawn yet. |
| `player` | The signed-in player. |

The server's words (for example `/maps/atlas` and `atlas_longitude`) stay as they are in
`src/net/protocol.ts`, even where the client uses other names.

## Layers

Each context has the folders it needs:

- `domain/`: plain TypeScript rules, such as `placementProblem`, `canAfford`, `canSupport`
  and `isReady`. Each one says which server rule it mirrors. No Phaser, no HTTP. Unit tested.
- `api/`: the context's server calls (`*Service` classes over `net/http.ts`).
- `application/`: use cases (`placeBuilding`, `removeBuilding`, `startProduction`,
  `collectProduction`, `refreshPopulation`). A use case checks what the client can know,
  calls the server, stores the server's answer in the village store and emits a domain
  event. It returns an `Outcome`: a value, or a message for the player.
- `ui/`: Phaser renderers, input controllers and DOM menus. They show state, listen to
  events and call use cases.

Outside the contexts:

- `game/`: the composition root. `main.ts` (webpack entry), `GameScene`, the world and HUD
  layers, the village toolbar, and `villageContext.ts`, which builds the one `VillageContext`
  that the scene hands to the UI.
- `shared/`: what every context uses. `Footprint`, the typed village store over
  `scene.registry`, the typed event bus over `scene.events`, `VillageContext` and `Outcome`,
  and the DOM `MenuView`.
- `net/` (HTTP and wire types), `render/` (isometric projection), `configuration/`,
  `testing/` (test helpers).

## Dependency rules

`.eslintrc.json` enforces these with `@typescript-eslint/no-restricted-imports`:

| Folder | May import |
|---|---|
| `contexts/*/domain` | `shared/`, other `domain/` modules |
| `contexts/*/api` | `net/`, `configuration/`, `shared/`, `domain/` |
| `contexts/*/application` | `domain/`, `api/`, `shared/`, `net/protocol` types, Phaser types |
| `contexts/*/ui` | anything except `game/` and `net/http` |
| `shared/` | `net/protocol` types only |
| `net/`, `render/` | no context, `game/` or `shared/` |
| `game/` | everything |

A context may use another context's module of the same or a lower layer. For example,
construction rules use storage and population rules, and the place use case reloads storage
through storage's API.

## Events

Input events (`tileClicked`, `buildingClicked`) and UI intents, which end in `Requested`
(`buildMenuRequested`, `placementRequested`, `productionMenuRequested`, ...), come from the
UI. Domain events say what happened (`buildingPlaced`,
`buildingRemoved`, `populationChanged`, `productionStarted`, `productionCollected`). The full
list with payload types is `VillageEvents` in `src/shared/villageEvents.ts`.

## Checks

```bash
npm run type-check && npm run lint && npm test -- --run && npm run build
```
