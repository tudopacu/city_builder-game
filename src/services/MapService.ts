import Phaser from "phaser";
import { ApiError, getJson } from '../net/http';
import {
    ContinentAccess,
    GetAtlasMarkersResponse,
    GetContinentAccessResponse,
    GetFirstMapResponse,
    GetMapResponse,
} from '../net/protocol';
import { AtlasMarker, GameMap, MapSummary } from '../models/GameMap';
import {Tile} from "../models/Tile";

// Loads a path and turns API refusals into messages the World Map can show.
// Network errors and aborts pass through unchanged.
async function loadOrExplain<T>(path: string, signal: AbortSignal | undefined, failed: string, signedOut = failed): Promise<T> {
    try {
        return await getJson<T>(path, signal);
    } catch (error) {
        if (error instanceof ApiError) {
            throw new Error(error.status === 401 ? signedOut : failed);
        }
        throw error;
    }
}

export class MapService {

    constructor(
        private scene: Phaser.Scene,
    ) {
        this.scene.events.on('tileClicked', (tile: Tile) => {
            this.tileClicked(tile);
        });
    }

    tileClicked(tile: Tile) {
        if (
            tile.player_building_id !== null &&
            tile.player_building_id !== undefined &&
            tile.player_building_id > 0
        ) {
            this.scene.events.emit('buildingClicked', tile.player_building_id);
        }
    }

    static async getContinentAccess(signal: AbortSignal): Promise<Map<string, ContinentAccess>> {
        let data: GetContinentAccessResponse;
        try {
            data = await getJson<GetContinentAccessResponse>('/maps/continents', signal);
        } catch (error) {
            if (!(error instanceof ApiError)) throw error;
            // The world overview is also visible before signing in.
            if (error.status === 401) return new Map();
            throw new Error('Continent unlocks could not be loaded.');
        }
        return new Map(data.continents.map(rule => [rule.continent, rule]));
    }

    static async getAtlasMarkers(signal: AbortSignal): Promise<AtlasMarker[]> {
        const data = await loadOrExplain<GetAtlasMarkersResponse>('/maps/atlas', signal,
            'Villages could not be loaded.', 'Sign in through the player portal to see the villages.');
        return data.maps;
    }

    static async getFirstMap(signal?: AbortSignal): Promise<MapSummary | null> {
        const data = await loadOrExplain<GetFirstMapResponse>('/maps/first', signal,
            'The village could not be loaded.', 'Sign in through the player portal to see the village.');
        return data.map;
    }

    static async getMap(id: number, signal?: AbortSignal): Promise<GameMap> {
        const { map } = await loadOrExplain<GetMapResponse>(`/game/map/${id}`, signal, 'The village map could not be opened.');
        // No building stands on a tile until the player's buildings are loaded (WorldLayer.enrichMap).
        return { ...map, terrains: map.terrains.map(terrain => ({ ...terrain, player_building_id: null })) };
    }
}
