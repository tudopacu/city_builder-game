import type Phaser from 'phaser';
import { getJson } from '../net/http';
import type { ResearchTree } from '../net/protocol';
import { GameMap } from '../models/GameMap';
import { ItemService } from './ItemService';

export function getResearch(): Promise<ResearchTree> {
    return getJson<ResearchTree>('/game/research');
}

export async function refreshVillageStock(scene: Phaser.Scene): Promise<void> {
    const map: GameMap | undefined = scene.registry.get('map');
    if (map) scene.registry.set('playerInventories', await ItemService.getPlayerInventories(map.id));
}
