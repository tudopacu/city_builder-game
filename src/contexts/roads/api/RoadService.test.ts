import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../configuration';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../../../testing/fetchStub';
import { RoadService } from './RoadService';

describe('RoadService', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('loads the roads of a map', async () => {
        const roads = [{
            id: 1,
            start_intersection: { id: 1, x: 0, y: 0 },
            end_intersection: { id: 2, x: 0, y: 4 },
            road_type: { id: 1, type: 'dirt' },
        }];
        const calls = stubFetch(jsonResponse({ roads }));

        expect(await RoadService.getRoads(4)).toEqual(roads);
        expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/roads/4`);
        expect(calls[0].init?.credentials).toBe('include');
    });

    it('returns no roads when the request fails', async () => {
        stubFetch(jsonResponse({ error: 'boom' }, 500));
        expect(await RoadService.getRoads(4)).toEqual([]);
    });
});
