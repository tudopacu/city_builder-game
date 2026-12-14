import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../configuration';
import { jsonResponse, stubFetch } from '../testing/fetchStub';
import { MapService } from './MapService';

describe('MapService', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe('getContinentAccess', () => {
        it('returns the unlock rules keyed by continent', async () => {
            const signal = new AbortController().signal;
            const continents = [
                { continent: 'asia', required_age: 'Lower Paleolithic', unlocked: false },
                { continent: 'europe', required_age: 'Middle Paleolithic', unlocked: true },
            ];
            const calls = stubFetch(jsonResponse({ continents }));

            const access = await MapService.getContinentAccess(signal);

            expect([...access.entries()]).toEqual([['asia', continents[0]], ['europe', continents[1]]]);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/maps/continents`);
            expect(calls[0].init?.credentials).toBe('include');
            expect(calls[0].init?.signal).toBe(signal);
        });

        it('treats a signed-out visitor as having no unlocks', async () => {
            stubFetch(jsonResponse({ error: 'unauthenticated' }, 401));
            expect((await MapService.getContinentAccess(new AbortController().signal)).size).toBe(0);
        });

        it('fails with a readable message on other errors', async () => {
            stubFetch(jsonResponse({ error: 'failed to load continent unlocks' }, 500));
            await expect(MapService.getContinentAccess(new AbortController().signal))
                .rejects.toThrow('Continent unlocks could not be loaded.');
        });
    });

    describe('getAtlasMarkers', () => {
        it('returns the villages placed on the atlas', async () => {
            const maps = [{ id: 1, name: 'Meroë', atlas_longitude: 33.75, atlas_latitude: 16.93 }];
            const calls = stubFetch(jsonResponse({ maps }));

            expect(await MapService.getAtlasMarkers(new AbortController().signal)).toEqual(maps);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/maps/atlas`);
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('asks a signed-out visitor to sign in', async () => {
            stubFetch(jsonResponse({ error: 'unauthenticated' }, 401));
            await expect(MapService.getAtlasMarkers(new AbortController().signal))
                .rejects.toThrow('Sign in through the player portal to see the villages.');
        });

        it('fails with a readable message on other errors', async () => {
            stubFetch(jsonResponse({ error: 'failed to load atlas markers' }, 500));
            await expect(MapService.getAtlasMarkers(new AbortController().signal))
                .rejects.toThrow('Villages could not be loaded.');
        });
    });

    describe('getFirstMap', () => {
        it('returns the first map, or null when there is none', async () => {
            const calls = stubFetch(jsonResponse({ map: { id: 1, name: 'Meroë' } }), jsonResponse({ map: null }));

            expect(await MapService.getFirstMap()).toEqual({ id: 1, name: 'Meroë' });
            expect(await MapService.getFirstMap()).toBeNull();
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/maps/first`);
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('asks a signed-out visitor to sign in', async () => {
            stubFetch(jsonResponse({ error: 'unauthenticated' }, 401));
            await expect(MapService.getFirstMap()).rejects.toThrow('Sign in through the player portal to see the village.');
        });

        it('fails with a readable message on other errors', async () => {
            stubFetch(jsonResponse({ error: 'failed to load map' }, 500));
            await expect(MapService.getFirstMap()).rejects.toThrow('The village could not be loaded.');
        });
    });

    describe('getMap', () => {
        it('returns the village map with its terrain', async () => {
            const signal = new AbortController().signal;
            const map = {
                id: 1, name: 'Meroë', width: 2, length: 1,
                terrains: [
                    { tile_id: 1, x: 0, y: 0, type: 'grass', walkable: true, set_x: 0, set_y: 0 },
                    { tile_id: 2, x: 1, y: 0, type: 'water', walkable: false, set_x: 1, set_y: 0 },
                ],
            };
            const calls = stubFetch(jsonResponse({ map }));

            expect(await MapService.getMap(1, signal)).toEqual(map);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/map/1`);
            expect(calls[0].init?.credentials).toBe('include');
            expect(calls[0].init?.signal).toBe(signal);
        });

        it('fails with a readable message when the map cannot be loaded', async () => {
            stubFetch(jsonResponse({ error: 'map not found' }, 404));
            await expect(MapService.getMap(9)).rejects.toThrow('The village map could not be opened.');
        });
    });

    describe('tile clicks', () => {
        // The parts of a Phaser scene that a MapService instance uses.
        function fakeScene(playerBuildings: unknown[]) {
            const handlers = new Map<string, (payload: unknown) => void>();
            const emitted: Array<[string, unknown]> = [];
            const scene = {
                registry: { get: (key: string) => (key === 'playerBuildings' ? playerBuildings : undefined) },
                events: {
                    on: (name: string, handler: (payload: unknown) => void) => handlers.set(name, handler),
                    emit: (name: string, payload: unknown) => emitted.push([name, payload]),
                },
            };
            new MapService(scene as unknown as Phaser.Scene);
            const click = (x: number, y: number) =>
                handlers.get('tileClicked')?.({ tile_id: 1, x, y, type: 'grass', walkable: true, set_x: 0, set_y: 0 });
            return { click, emitted };
        }

        it('opens the building that covers the clicked tile', () => {
            const farm = { id: 4, x: 2, y: 2, building: { width: 2, length: 2 } };
            const { click, emitted } = fakeScene([farm]);

            click(3, 3);
            click(2, 2);
            expect(emitted).toEqual([['buildingClicked', 4], ['buildingClicked', 4]]);
        });

        it('does nothing for a free tile', () => {
            const { click, emitted } = fakeScene([{ id: 4, x: 2, y: 2, building: { width: 2, length: 2 } }]);
            click(1, 1);
            click(4, 2);
            expect(emitted).toEqual([]);
        });
    });
});
