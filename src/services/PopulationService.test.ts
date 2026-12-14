import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../configuration';
import { BuildingWithDetails } from '../net/protocol';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../testing/fetchStub';
import { POPULATION_CHANGED_EVENT, PopulationService } from './PopulationService';

function building(populationCost: number, populationCapacity = 0): BuildingWithDetails {
    return {
        id: 1, name: 'Hut', image_url: '', description: '', width: 1, length: 1, building_category: 'Housing',
        population_cost: populationCost, population_capacity: populationCapacity, costs: [], productions: [],
    };
}

// The parts of a Phaser scene that PopulationService uses.
function fakeScene() {
    const values = new Map<string, unknown>();
    const emitted: Array<[string, unknown]> = [];
    const delayed: Array<{ delay: number; callback: () => void }> = [];
    const scene = {
        registry: {
            get: (key: string) => values.get(key),
            set: (key: string, value: unknown) => { values.set(key, value); },
        },
        events: {
            emit: (name: string, payload: unknown) => { emitted.push([name, payload]); return true; },
        },
        time: {
            delayedCall: (delay: number, callback: () => void) => { delayed.push({ delay, callback }); },
        },
    };
    return { scene: scene as unknown as Phaser.Scene, emitted, delayed };
}

describe('PopulationService', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('getPopulation', () => {
        it('loads the population of a map', async () => {
            const calls = stubFetch(jsonResponse({ population: { total: 10, used: 4, available: 6 } }));

            expect(await PopulationService.getPopulation(4)).toEqual({ total: 10, used: 4, available: 6 });
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/get_player_population/4`);
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('returns null when the population is unknown', async () => {
            stubFetch(jsonResponse({ error: 'failed to load population' }, 500));
            expect(await PopulationService.getPopulation(4)).toBeNull();

            stubFetch(jsonResponse({}));
            expect(await PopulationService.getPopulation(4)).toBeNull();

            stubFetch(new TypeError('network down'));
            expect(await PopulationService.getPopulation(4)).toBeNull();
        });
    });

    describe('building checks', () => {
        it('reads the population a building uses and provides', () => {
            expect(PopulationService.getCost(building(3))).toBe(3);
            expect(PopulationService.getCapacity(building(0, 5))).toBe(5);
        });

        it('allows a building when its cost fits, it costs nothing, or the population is unknown', () => {
            const population = { total: 10, used: 7, available: 3 };
            expect(PopulationService.hasEnoughFor(building(3), population)).toBe(true);
            expect(PopulationService.hasEnoughFor(building(4), population)).toBe(false);
            expect(PopulationService.hasEnoughFor(building(0), { total: 0, used: 0, available: 0 })).toBe(true);
            expect(PopulationService.hasEnoughFor(building(4), null)).toBe(true);
        });
    });

    describe('refresh', () => {
        it('stores the population and tells listeners', async () => {
            stubFetch(jsonResponse({ population: { total: 10, used: 4, available: 6 } }));
            const { scene, emitted, delayed } = fakeScene();

            await PopulationService.refresh(scene, 4);

            expect(PopulationService.getCurrent(scene)).toEqual({ total: 10, used: 4, available: 6 });
            expect(emitted).toEqual([[POPULATION_CHANGED_EVENT, { total: 10, used: 4, available: 6 }]]);
            expect(delayed).toEqual([]);
        });

        it('makes the population unknown after a failed read and retries later', async () => {
            stubFetch(
                jsonResponse({ error: 'failed to load population' }, 500),
                jsonResponse({ population: { total: 2, used: 1, available: 1 } }),
            );
            const { scene, emitted, delayed } = fakeScene();

            await PopulationService.refresh(scene, 4);

            expect(PopulationService.getCurrent(scene)).toBeNull();
            expect(emitted).toEqual([[POPULATION_CHANGED_EVENT, null]]);
            expect(delayed.map(call => call.delay)).toEqual([2000]);

            delayed[0].callback();
            await vi.waitFor(() => expect(PopulationService.getCurrent(scene)).toEqual({ total: 2, used: 1, available: 1 }));
        });

        it('ignores a slow response that a newer refresh has overtaken', async () => {
            const pending: Array<(response: Response) => void> = [];
            vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => pending.push(resolve))));
            const { scene, emitted } = fakeScene();

            const older = PopulationService.refresh(scene, 4);
            const newer = PopulationService.refresh(scene, 4);
            pending[1](jsonResponse({ population: { total: 10, used: 5, available: 5 } }));
            await newer;
            pending[0](jsonResponse({ population: { total: 10, used: 1, available: 9 } }));
            await older;

            expect(PopulationService.getCurrent(scene)).toEqual({ total: 10, used: 5, available: 5 });
            expect(emitted).toEqual([[POPULATION_CHANGED_EVENT, { total: 10, used: 5, available: 5 }]]);
        });
    });
});
