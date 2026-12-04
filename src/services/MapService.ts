import { AtlasMarker, GameMap, MapSummary } from '../models/GameMap';
import { CONFIG } from '../configuration';
import Phaser from "phaser";
import {Tile} from "../models/Tile";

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

    static async getAtlasMarkers(signal: AbortSignal): Promise<AtlasMarker[]> {
        const response = await fetch(`${CONFIG.backendUrl}/maps/atlas`, { credentials: 'include', signal });
        if (response.status === 401) throw new Error('Sign in through the player portal to see the villages.');
        if (!response.ok) throw new Error('Villages could not be loaded.');
        const data: { maps: AtlasMarker[] } = await response.json();
        return data.maps;
    }

    static async getFirstMap(signal?: AbortSignal): Promise<MapSummary | null> {
        const response = await fetch(`${CONFIG.backendUrl}/maps/first`, { credentials: 'include', signal });
        if (response.status === 401) throw new Error('Sign in through the player portal to see the village.');
        if (!response.ok) throw new Error('The village could not be loaded.');
        const data: { map: MapSummary | null } = await response.json();
        return data.map;
    }

    static async getMap(id: number, signal?: AbortSignal): Promise<GameMap> {
        const response = await fetch(`${CONFIG.backendUrl}/game/map/${id}`, { credentials: 'include', signal });
        if (!response.ok) throw new Error('The village map could not be opened.');
        const data: { map: GameMap } = await response.json();
        return data.map;
    }
}
