import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../configuration';
import { jsonResponse, stubFetch } from '../../../testing/fetchStub';
import { WorldMapService } from './WorldMapService';

describe('WorldMapService', () => {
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

            const access = await WorldMapService.getContinentAccess(signal);

            expect([...access.entries()]).toEqual([['asia', continents[0]], ['europe', continents[1]]]);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/maps/continents`);
            expect(calls[0].init?.credentials).toBe('include');
            expect(calls[0].init?.signal).toBe(signal);
        });

        it('treats a signed-out visitor as having no unlocks', async () => {
            stubFetch(jsonResponse({ error: 'unauthenticated' }, 401));
            expect((await WorldMapService.getContinentAccess(new AbortController().signal)).size).toBe(0);
        });

        it('fails with a readable message on other errors', async () => {
            stubFetch(jsonResponse({ error: 'failed to load continent unlocks' }, 500));
            await expect(WorldMapService.getContinentAccess(new AbortController().signal))
                .rejects.toThrow('Continent unlocks could not be loaded.');
        });
    });

    describe('getVillageMarkers', () => {
        it('returns the villages placed on the World Map', async () => {
            const maps = [{ id: 1, name: 'Meroë', atlas_longitude: 33.75, atlas_latitude: 16.93 }];
            const calls = stubFetch(jsonResponse({ maps }));

            expect(await WorldMapService.getVillageMarkers(new AbortController().signal)).toEqual(maps);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/maps/atlas`);
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('asks a signed-out visitor to sign in', async () => {
            stubFetch(jsonResponse({ error: 'unauthenticated' }, 401));
            await expect(WorldMapService.getVillageMarkers(new AbortController().signal))
                .rejects.toThrow('Sign in through the player portal to see the villages.');
        });

        it('fails with a readable message on other errors', async () => {
            stubFetch(jsonResponse({ error: 'failed to load atlas markers' }, 500));
            await expect(WorldMapService.getVillageMarkers(new AbortController().signal))
                .rejects.toThrow('Villages could not be loaded.');
        });
    });
});
