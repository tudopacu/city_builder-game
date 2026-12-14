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
import {buildingAt} from "../domain/construction";
import {villageStore} from "../application/villageStore";
import {villageEvents} from "../application/villageEvents";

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
        villageEvents(this.scene).on('tileClicked', (tile: Tile) => {
            this.tileClicked(tile);
        });
    }

    // A click on any tile a building covers opens that building.
    tileClicked(tile: Tile) {
        const playerBuildings = villageStore(this.scene).get('playerBuildings');
        const playerBuildingId = buildingAt(playerBuildings, tile);
        if (playerBuildingId !== null) {
            villageEvents(this.scene).emit('buildingClicked', playerBuildingId);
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
        return map;
    }
}
