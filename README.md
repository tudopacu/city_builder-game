# city_builder-game

An isometric city builder game built with Phaser 3 and TypeScript.

## Features

- **Isometric Map Rendering**: Displays a grid-based isometric map with tile-based graphics
- **Backend Integration**: Fetches map data from a backend API with cookie-based authentication
- **Player Authentication**: Loads the signed-in player using the existing API session
- **Interactive Camera**: Pan and zoom controls for navigating the map
- **TypeScript**: Fully typed codebase for better developer experience
- **Modular Architecture**: Clean separation of concerns with services, scenes, and types

## World Map

The game opens on a world map. Choose a continent and then a historic region using
the map or its index. The region shows villages returned by the authenticated
`GET /maps/atlas` endpoint whose coordinates fall inside its outline. In CMS →
Maps, set both coordinates to place a village or clear both to hide it. The
optional marker icon is a CDN asset path. Selecting a village opens its map.
The World Map button opens the World Map.

The World Map ships with the game and uses [Natural Earth map units](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-details/),
[rivers](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-rivers-lake-centerlines/)
and [Natural Earth II relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-2/).
The regions are approximate game areas spanning different periods. The migration initially places the map with the lowest ID
near the [archaeological site of Meroë](https://whc.unesco.org/en/list/1336/).
To rebuild the geographic assets, see `tools/build_world_map.py` and `tools/world-map-regions.json`.

## Project Structure

The code is grouped by game concept (bounded context), and inside each context by layer.
See `IMPLEMENTATION.md` for the rules between them.

```
city_builder-game/
├── src/
│   ├── contexts/             # One folder per game concept
│   │   ├── worldMap/         # Continents, regions, village markers (the game's first page)
│   │   ├── villageMap/       # A village's terrain: loading and drawing it
│   │   ├── construction/     # Placing, removing and clicking buildings
│   │   ├── production/       # Starting and collecting production
│   │   ├── storage/          # Items, stock and storage capacity
│   │   ├── population/       # Housing and population balance
│   │   ├── roads/            # Roads (loaded, not drawn yet)
│   │   └── player/           # The signed-in player
│   │       # each with domain/ (rules), api/ (server calls), application/ (use cases), ui/
│   ├── game/                 # Composition root: main.ts (entry), GameScene, layers, toolbar
│   ├── shared/               # Footprint, typed village store and events, Outcome, MenuView
│   ├── net/
│   │   ├── http.ts           # The one fetch wrapper (cookie auth, ApiError)
│   │   └── protocol.ts       # Request and response types, mirroring the Go DTOs
│   ├── render/
│   │   └── isoProjection.ts  # Tile <-> isometric pixel conversion, tile frame size
│   ├── configuration/        # API and CDN URLs
│   ├── testing/              # Test helpers (not bundled)
│   ├── assets/               # world-map/ and portal/ artwork and styles
│   └── index.html            # HTML template
├── tools/                    # build_world_map.py: rebuilds the World Map geography
├── dist/                     # Build output (generated)
├── package.json
├── tsconfig.json
├── webpack.config.js
└── .eslintrc.json            # Lint rules, including the layer boundaries
```

## Setup

1. Install dependencies:
```bash
npm install
```

2. Build the project:
```bash
npm run build
```

3. For development with hot reload:
```bash
npm run dev
```

## Usage

### Basic Usage

The game can be started by calling the `startCityBuilderGame` function with the required configuration:

```typescript
import { startGame } from './src/game/main';

// Start the game with player info
startGame({
  player: {
    id: 'user-123',
    username: 'PlayerName'
  }
});
```

### Integration Example

When embedding in a web application:

```html
<!DOCTYPE html>
<html>
<head>
    <title>City Builder</title>
</head>
<body>
    <div id="game-container"></div>
    <script src="bundle.js"></script>
    <script>
        // Call from your application
        window.startCityBuilderGame({
            player: {
                id: getCurrentUserId(),
                username: getCurrentUsername()
            }
        });
    </script>
</body>
</html>
```

## Backend API

The game talks REST to `city_builder-api`, which owns all game state. Every request and
response type is in `src/net/protocol.ts`, next to the name of the Go struct it mirrors:
change both together. Requests go through `src/net/http.ts`, which sends the session
cookie (`credentials: 'include'`) and turns refusals into `ApiError`.

## Game Controls

- **Mouse Drag**: Pan the camera around the map
- **Mouse Wheel**: Zoom in/out
- **Build**: choose a building, then left-click to place it; right-click or ESC cancels
- **Remove**: click a building to remove it; ESC cancels
- **Click a building**: open its storage or production menu

## Development

### Available Scripts

- `npm run build` - Build for production
- `npm run dev` - Start development server with hot reload
- `npm run watch` - Build in watch mode
- `npm run lint` - Run ESLint (including the layer boundaries)
- `npm run type-check` - Run TypeScript type checking (`npm run typecheck` works too)
- `npm test -- --run` - Run the unit tests once (vitest)

### Development Mode

Open the game dev server to browse the World Map. Sign in through the portal to use
the protected map endpoints and enter a settlement.

## Technical Details

### Cookie Management

The portal opens the configured game URL. The browser sends the API’s
`auth_token` cookie with game requests through `credentials: 'include'`,
including after a refresh. Older links containing a `token` query parameter
are cleaned when the game page loads.

### Isometric Rendering

The game uses diamond-shaped isometric tiles with the following dimensions:
- Tile Width: 64 pixels
- Tile Height: 32 pixels

Tiles are rendered using coordinate transformation:
```typescript
isoX = (x - y) * (tileWidth / 2)
isoY = (x + y) * (tileHeight / 2)
```

## License

MIT
