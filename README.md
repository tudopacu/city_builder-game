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

```
city_builder-game/
├── src/
│   ├── scenes/           # Phaser game scenes
│   │   └── GameScene.ts  # Main game scene with isometric map
│   ├── net/              # Backend API access
│   │   ├── http.ts       # The one fetch wrapper (cookie auth, ApiError)
│   │   └── protocol.ts   # Request and response types, mirroring the Go DTOs
│   ├── render/
│   │   └── isoProjection.ts # Tile <-> isometric pixel conversion
│   ├── services/         # Service layer, calls the API through net/http.ts
│   ├── types/            # TypeScript type definitions
│   │   └── index.ts      # Shared interfaces
│   ├── index.html        # HTML template
│   └── main.ts           # Game entry point
├── dist/                 # Build output (generated)
├── package.json          # Project dependencies
├── tsconfig.json         # TypeScript configuration
├── webpack.config.js     # Webpack build configuration
└── .eslintrc.json        # ESLint configuration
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
import { startGame } from './src/main';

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

The game expects the backend to provide the following endpoint:

### GET /api/map

Returns isometric map data with the following structure:

```typescript
{
  width: number,      // Map width in tiles
  height: number,     // Map height in tiles
  tiles: [
    {
      x: number,           // Tile X coordinate
      y: number,           // Tile Y coordinate
      tileType: string,    // Type: 'grass', 'water', 'dirt', 'road'
      buildingId?: string  // Optional building ID if tile has a building
    }
  ]
}
```

**Authentication**: The request includes the authentication cookie set by the backend at login.

**Fallback**: If the backend is unavailable, the game will use a default 10x10 grass map for testing.

## Game Controls

- **Mouse Drag**: Pan the camera around the map
- **Mouse Wheel**: Zoom in/out
- **Click**: Interact with tiles (future feature)

## Development

### Available Scripts

- `npm run build` - Build for production
- `npm run dev` - Start development server with hot reload
- `npm run watch` - Build in watch mode
- `npm run lint` - Run ESLint
- `npm run type-check` - Run TypeScript type checking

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
