import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../configuration';
import type { BuildingCurrentProduction, GameMap, PlayerBuilding } from '../../../net/protocol';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../../../testing/fetchStub';
import { testVillageContext } from '../../../testing/villageContext';
import { collectProduction, startProduction } from './production';

const now = Date.parse('2026-12-14T10:00:00Z');
const map: GameMap = { id: 7, name: 'Meroë', width: 1, length: 1, terrains: [] };
const bakery: PlayerBuilding = {
    id: 5, building: { id: 3, name: 'Bakery', description: '', width: 1, length: 1, building_category: 'Production' },
    level: 1, x: 0, y: 0, building_current_production: null,
};
const job: BuildingCurrentProduction = {
    id: 1, end_time: '2026-12-14T09:59:00Z', status: 'PENDING', building_production_id: 12, item_name: 'Bread', quantity: 2,
};
const stock = [{ id: 1, player_building_id: 9, capacity: 10, items: [{ id: 1, item_id: 8, quantity: 3 }] }];

describe('production use cases', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('starts a production and stores the job the server returns', async () => {
        const { context, emitted } = testVillageContext({ playerBuildings: [bakery] }, now);
        const calls = stubFetch(jsonResponse({ building_current_production: job }));

        const recipe = { building_production_id: 12, item_id: 8, item_name: 'Bread', quantity: 2, production_time_seconds: 60 };
        expect(await startProduction(context, 5, recipe)).toEqual({ ok: true, value: job });
        expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/start_production/5/12`);
        expect(context.store.get('playerBuildings')[0].building_current_production).toEqual(job);
        expect(emitted).toEqual([['productionStarted', 5]]);
    });

    it('says so when the server does not start the production', async () => {
        const { context, emitted } = testVillageContext({ playerBuildings: [bakery] }, now);
        stubFetch(jsonResponse({ error: 'busy' }, 400));

        const recipe = { building_production_id: 12, item_id: 8, item_name: 'Bread', quantity: 2, production_time_seconds: 60 };
        expect(await startProduction(context, 5, recipe)).toEqual({ ok: false, message: 'The production could not be started.' });
        expect(context.store.get('playerBuildings')).toEqual([bakery]);
        expect(emitted).toEqual([]);
    });

    it('collects a ready job, reloads the stock and clears the job', async () => {
        const working = { ...bakery, building_current_production: job };
        const { context, emitted } = testVillageContext({ map, playerBuildings: [working], playerInventories: stock }, now);
        const after = [{ ...stock[0], items: [{ id: 1, item_id: 8, quantity: 5 }] }];
        const calls = stubFetch(jsonResponse({ message: 'ok' }), jsonResponse({ player_inventory: { player_inventories: after } }));

        expect(await collectProduction(context, 5, job)).toEqual({ ok: true, value: undefined });
        expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/collect_production/5/12`);
        expect(calls[0].init?.method).toBe('PUT');
        expect(context.store.get('playerInventories')).toEqual(after);
        expect(context.store.get('playerBuildings')[0].building_current_production).toBeNull();
        expect(emitted).toEqual([['productionCollected', 5]]);
    });

    it('does not ask the server when the job is not ready or does not fit', async () => {
        stubFetch();
        const early = testVillageContext({ map, playerInventories: stock }, Date.parse('2026-12-14T09:58:00Z'));
        expect(await collectProduction(early.context, 5, job))
            .toEqual({ ok: false, message: 'This production is not ready yet.' });

        const full = testVillageContext({ map, playerInventories: [{ ...stock[0], capacity: 4 }] }, now);
        expect(await collectProduction(full.context, 5, job))
            .toEqual({ ok: false, message: 'Not enough space in the storage. Missing 1 unit of space.' });
    });

    it('keeps the job when the server refuses to collect', async () => {
        const working = { ...bakery, building_current_production: job };
        const { context, emitted } = testVillageContext({ map, playerBuildings: [working], playerInventories: stock }, now);
        stubFetch(jsonResponse({ error: 'not enough capacity' }, 400));

        expect(await collectProduction(context, 5, job)).toEqual({ ok: false, message: 'The production could not be collected.' });
        expect(context.store.get('playerBuildings')[0].building_current_production).toEqual(job);
        expect(emitted).toEqual([]);
    });
});
