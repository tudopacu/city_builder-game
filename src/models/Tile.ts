import type { Terrain } from '../net/protocol';

// A terrain tile as the client uses it: it also knows which player building stands on it.
// player_building_id is filled in on the client (WorldLayer.enrichMap); the API does not send it.
export interface Tile extends Terrain {
    player_building_id: number | null;
}
