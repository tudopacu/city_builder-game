import { EventEmitter } from 'node:events';
import { VillageContext } from '../application/villageContext';
import { Emitter, VillageEventBus, VillageEventName } from '../application/villageEvents';
import { VillageState, VillageStore } from '../application/villageStore';

// A use-case context backed by plain maps instead of a Phaser scene. Not part of the game bundle.
export function testVillageContext(state: Partial<VillageState> = {}, now = Date.parse('2026-12-14T10:00:00Z')) {
    const values = new Map<string, unknown>(Object.entries(state));
    const emitter = new EventEmitter();
    const emitted: Array<[VillageEventName, ...unknown[]]> = [];
    const originalEmit = emitter.emit.bind(emitter);
    emitter.emit = (name: string, ...args: unknown[]) => {
        emitted.push([name as VillageEventName, ...args]);
        return originalEmit(name, ...args);
    };
    const populationRefreshes: number[] = [];
    const context: VillageContext = {
        store: new VillageStore({ get: key => values.get(key), set: (key, value) => values.set(key, value) }),
        events: new VillageEventBus(emitter as EventEmitter & Emitter),
        refreshPopulation: async mapId => { populationRefreshes.push(mapId); },
        now: () => now,
    };
    return { context, emitted, populationRefreshes };
}
