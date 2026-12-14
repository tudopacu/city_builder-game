import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../configuration';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../../../testing/fetchStub';
import { PopulationService } from './PopulationService';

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
});
