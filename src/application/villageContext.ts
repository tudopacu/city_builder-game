import type Phaser from 'phaser';
import { refreshPopulation } from '../contexts/population/application/population';
import { VillageEventBus, villageEvents } from './villageEvents';
import { VillageStore, villageStore } from './villageStore';

/** What the use cases need from the open village. Tests pass their own. */
export interface VillageContext {
    store: VillageStore;
    events: VillageEventBus;
    /** Reloads the population from the server and tells listeners. */
    refreshPopulation(mapId: number): Promise<void>;
    /** Milliseconds since the epoch. */
    now(): number;
}

export function villageContext(scene: Phaser.Scene): VillageContext {
    return {
        store: villageStore(scene),
        events: villageEvents(scene),
        refreshPopulation: mapId => refreshPopulation(scene, mapId),
        now: () => Date.now(),
    };
}

/** The result of a use case: its value, or a message to show the player. */
export type Outcome<T = undefined> =
    | { ok: true; value: T }
    | { ok: false; message: string };

export function succeeded<T>(value: T): Outcome<T> {
    return { ok: true, value };
}

export function failed<T = never>(message: string): Outcome<T> {
    return { ok: false, message };
}
