import type Phaser from 'phaser';
import { refreshPopulation } from '../contexts/population/application/population';
import type { VillageContext } from '../shared/villageContext';
import { villageEvents } from '../shared/villageEvents';
import { villageStore } from '../shared/villageStore';

/** The use-case context of the village open in `scene`. GameScene builds it once and hands it to the UI. */
export function villageContext(scene: Phaser.Scene): VillageContext {
    return {
        store: villageStore(scene),
        events: villageEvents(scene),
        refreshPopulation: mapId => refreshPopulation(scene, mapId),
        now: () => Date.now(),
    };
}
