import type Phaser from 'phaser';
import type { Population } from '../../../net/protocol';
import { villageStore } from '../../../application/villageStore';
import {villageEvents} from "../../../application/villageEvents";
import { PopulationService } from '../api/PopulationService';

// After a failed read the population is unknown, so we try again a few times.
const RETRY_DELAY_MS = 2000;
const MAX_RETRIES = 5;

interface RefreshState {
    mapId: number;
    // Id of the newest refresh. A response for an older id is out of date and ignored.
    latestRequestId: number;
    retries: number;
    inFlight: boolean;
}

const refreshStates = new WeakMap<Phaser.Scene, RefreshState>();

// Reloads the population from the backend, stores it and tells the HUD and menus.
// The backend is the source of truth, so this runs after every build or removal.
//
// - Overlapping refreshes are safe: only the newest one may change the stored value,
//   so a slow earlier response cannot bring back an older balance.
// - A failed read makes the population unknown (null) instead of leaving a zero or an
//   old value behind, and retries a few times. While it is unknown the client does not
//   block building, and the backend decides.
export async function refreshPopulation(scene: Phaser.Scene, mapId: number): Promise<void> {
    const state = refreshStates.get(scene) ?? {
        mapId, latestRequestId: 0, retries: 0, inFlight: false,
    };
    state.mapId = mapId;
    const requestId = ++state.latestRequestId;
    state.inFlight = true;
    refreshStates.set(scene, state);

    const population = await PopulationService.getPopulation(mapId);

    if (requestId !== state.latestRequestId) {
        // A newer refresh started while this one was running. It decides the result.
        return;
    }
    state.inFlight = false;

    if (population) {
        state.retries = 0;
        publish(scene, population);
        return;
    }

    // The balance can no longer be trusted, so do not show or enforce an old one.
    publish(scene, null);
    scheduleRetry(scene, state);
}

// Starts a refresh when the population is unknown and none is running. The build menu
// calls this when it opens, so a player can always recover without reloading.
export function ensurePopulationLoaded(scene: Phaser.Scene): void {
    const state = refreshStates.get(scene);
    if (!state || state.inFlight || currentPopulation(scene) !== null) {
        return;
    }
    state.retries = 0;
    void refreshPopulation(scene, state.mapId);
}

// Null means unknown: not loaded yet, or the last read failed.
export function currentPopulation(scene: Phaser.Scene): Population | null {
    return villageStore(scene).get('population');
}

function publish(scene: Phaser.Scene, population: Population | null): void {
    villageStore(scene).set('population', population);
    villageEvents(scene).emit('populationChanged', population);
}

function scheduleRetry(scene: Phaser.Scene, state: RefreshState): void {
    if (state.retries >= MAX_RETRIES) {
        return;
    }
    state.retries++;
    const expectedRequestId = state.latestRequestId;

    scene.time.delayedCall(RETRY_DELAY_MS * state.retries, () => {
        // Skip if something else refreshed in the meantime.
        if (state.latestRequestId !== expectedRequestId) {
            return;
        }
        void refreshPopulation(scene, state.mapId);
    });
}
