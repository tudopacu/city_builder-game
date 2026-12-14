import type { VillageEventBus } from './villageEvents';
import type { VillageStore } from './villageStore';

/** What the use cases need from the open village. game/villageContext.ts builds it; tests pass their own. */
export interface VillageContext {
    store: VillageStore;
    events: VillageEventBus;
    /** Reloads the population from the server and tells listeners. */
    refreshPopulation(mapId: number): Promise<void>;
    /** Milliseconds since the epoch. */
    now(): number;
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
