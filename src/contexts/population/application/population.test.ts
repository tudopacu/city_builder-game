import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../../../testing/fetchStub';
import { currentPopulation, refreshPopulation } from './population';

// The parts of a Phaser scene that the population use case uses.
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

describe('population', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('refreshPopulation', () => {
        it('stores the population and tells listeners', async () => {
            stubFetch(jsonResponse({ population: { total: 10, used: 4, available: 6 } }));
            const { scene, emitted, delayed } = fakeScene();

            await refreshPopulation(scene, 4);

            expect(currentPopulation(scene)).toEqual({ total: 10, used: 4, available: 6 });
            expect(emitted).toEqual([['populationChanged', { total: 10, used: 4, available: 6 }]]);
            expect(delayed).toEqual([]);
        });

        it('makes the population unknown after a failed read and retries later', async () => {
            stubFetch(
                jsonResponse({ error: 'failed to load population' }, 500),
                jsonResponse({ population: { total: 2, used: 1, available: 1 } }),
            );
            const { scene, emitted, delayed } = fakeScene();

            await refreshPopulation(scene, 4);

            expect(currentPopulation(scene)).toBeNull();
            expect(emitted).toEqual([['populationChanged', null]]);
            expect(delayed.map(call => call.delay)).toEqual([2000]);

            delayed[0].callback();
            await vi.waitFor(() => expect(currentPopulation(scene)).toEqual({ total: 2, used: 1, available: 1 }));
        });

        it('ignores a slow response that a newer refresh has overtaken', async () => {
            const pending: Array<(response: Response) => void> = [];
            vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => pending.push(resolve))));
            const { scene, emitted } = fakeScene();

            const older = refreshPopulation(scene, 4);
            const newer = refreshPopulation(scene, 4);
            pending[1](jsonResponse({ population: { total: 10, used: 5, available: 5 } }));
            await newer;
            pending[0](jsonResponse({ population: { total: 10, used: 1, available: 9 } }));
            await older;

            expect(currentPopulation(scene)).toEqual({ total: 10, used: 5, available: 5 });
            expect(emitted).toEqual([['populationChanged', { total: 10, used: 5, available: 5 }]]);
        });
    });
});
