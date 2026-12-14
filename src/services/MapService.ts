import Phaser from "phaser";
import { loadOrExplain } from '../net/http';
import { GetFirstMapResponse, GetMapResponse } from '../net/protocol';
import { GameMap, MapSummary } from '../models/GameMap';
import {Tile} from "../models/Tile";
import {buildingAt} from "../domain/construction";
import {villageStore} from "../application/villageStore";
import {villageEvents} from "../application/villageEvents";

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
