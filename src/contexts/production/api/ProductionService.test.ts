import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../configuration';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../../../testing/fetchStub';
import { ProductionService } from './ProductionService';

const currentProduction = {
    id: 3,
    end_time: '2026-12-14T10:00:00Z',
    status: 'PENDING',
    building_production_id: 12,
    item_name: 'Bread',
    quantity: 2,
};

describe('ProductionService', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('startProduction', () => {
        it('POSTs the recipe and returns the new production', async () => {
            const calls = stubFetch(jsonResponse({
                building_current_production: currentProduction,
                current_timestamp: '2026-12-14T09:59:00Z',
            }, 201));

            expect(await ProductionService.startProduction(5, 12)).toEqual(currentProduction);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/start_production/5/12`);
            expect(calls[0].init?.method).toBe('POST');
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('returns null when the backend refuses or cannot be reached', async () => {
            stubFetch(jsonResponse({ error: 'production already in progress' }, 409));
            expect(await ProductionService.startProduction(5, 12)).toBeNull();

            stubFetch(new TypeError('network down'));
            expect(await ProductionService.startProduction(5, 12)).toBeNull();
        });
    });

    describe('collectProduction', () => {
        it('PUTs the collection and reports success', async () => {
            const calls = stubFetch(jsonResponse({ message: 'production collected successfully' }));

            expect(await ProductionService.collectProduction(5, 12)).toBe(true);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/collect_production/5/12`);
            expect(calls[0].init?.method).toBe('PUT');
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('reports failure when the backend refuses or cannot be reached', async () => {
            stubFetch(jsonResponse({ error: 'not enough capacity: available 1, requested 2' }, 400));
            expect(await ProductionService.collectProduction(5, 12)).toBe(false);

            stubFetch(new TypeError('network down'));
            expect(await ProductionService.collectProduction(5, 12)).toBe(false);
        });
    });
});
