import type { GameMap as GameMapPayload } from '../net/protocol';
import { Tile } from './Tile';

export type { AtlasMarker, MapSummary } from '../net/protocol';

// The village map as the client uses it, with terrain tiles that know their building.
export interface GameMap extends Omit<GameMapPayload, 'terrains'> {
    terrains: Tile[];
}
