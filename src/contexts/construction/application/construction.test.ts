import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../configuration';
import type { BuildingWithDetails, GameMap, PlayerBuilding } from '../../../net/protocol';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../../../testing/fetchStub';
import { testVillageContext } from '../../../testing/villageContext';
import { NOT_ENOUGH_ITEMS, NOT_ENOUGH_POPULATION, placeBuilding, removeBuilding } from './construction';

const map: GameMap = {
    id: 7, name: 'Meroë', width: 3, length: 3,
    terrains: [0, 1, 2].flatMap(x => [0, 1, 2].map(y => ({
        tile_id: 1, x, y, type: x === 2 && y === 2 ? 'water' : 'grass', walkable: true, set_x: 0, set_y: 0,
    }))),
};
const barn: BuildingWithDetails = {
    id: 2, name: 'Barn', description: '', width: 2, length: 2, building_category: 'Storage',
    population_capacity: 0, population_cost: 2, costs: [{ item_id: 5, item_name: 'Wood', quantity: 3 }], productions: [],
};
const stock = [{ id: 1, player_building_id: 9, capacity: 20, items: [{ id: 1, item_id: 5, quantity: 4 }] }];
const placed: PlayerBuilding = {
    id: 42, building: { id: 2, name: 'Barn', description: '', width: 2, length: 2, building_category: 'Storage' },
    level: 1, x: 0, y: 0, building_current_production: null,
};

describe('construction use cases', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('placeBuilding', () => {
        const ready = () => testVillageContext({
            map, playerInventories: stock, population: { total: 5, used: 1, available: 4 },
        });

        it('stores the building the server returns, then reloads stock and population', async () => {
            const { context, emitted, populationRefreshes } = ready();
            const after = [{ ...stock[0], items: [{ id: 1, item_id: 5, quantity: 1 }] }];
            const calls = stubFetch(
                jsonResponse({ player_building: placed }, 201),
                jsonResponse({ player_inventory: { player_inventories: after } }),
            );

            const outcome = await placeBuilding(context, barn, { x: 0, y: 0, width: 2, length: 2 });

            expect(outcome).toEqual({ ok: true, value: placed });
            expect(JSON.parse(String(calls[0].init?.body))).toEqual({ map_id: 7, building_id: 2, x: 0, y: 0 });
            expect(calls[1].url).toBe(`${CONFIG.backendUrl}/game/get_player_inventories/7`);
            expect(context.store.get('playerBuildings')).toEqual([placed]);
            expect(context.store.get('playerBuildings')[0].building.building_category).toBe('Storage');
            expect(context.store.get('playerInventories')).toEqual(after);
            expect(emitted).toEqual([['buildingPlaced', placed]]);
            expect(populationRefreshes).toEqual([7]);
        });

        it('says why without asking the server when the client already knows the answer', async () => {
            stubFetch();
            const outside = ready();
            expect(await placeBuilding(outside.context, barn, { x: 2, y: 0, width: 2, length: 2 }))
                .toEqual({ ok: false, message: 'The building does not fit on the map here.' });

            const water = ready();
            expect(await placeBuilding(water.context, barn, { x: 1, y: 1, width: 2, length: 2 }))
                .toEqual({ ok: false, message: 'Buildings need grass or dirt, but the tile at (2, 2) is water.' });

            const poor = testVillageContext({ map, playerInventories: [], population: null });
            expect(await placeBuilding(poor.context, barn, { x: 0, y: 0, width: 2, length: 2 }))
                .toEqual({ ok: false, message: NOT_ENOUGH_ITEMS });

            const crowded = testVillageContext({ map, playerInventories: stock, population: { total: 1, used: 0, available: 1 } });
            expect(await placeBuilding(crowded.context, barn, { x: 0, y: 0, width: 2, length: 2 }))
                .toEqual({ ok: false, message: NOT_ENOUGH_POPULATION });

            const empty = testVillageContext();
            expect(await placeBuilding(empty.context, barn, { x: 0, y: 0, width: 2, length: 2 }))
                .toEqual({ ok: false, message: 'The village is not loaded yet.' });
        });

        it('passes on the server reason and changes nothing when the server refuses', async () => {
            const { context, emitted, populationRefreshes } = ready();
            stubFetch(jsonResponse({ error: 'building overlaps with an existing building' }, 400));

            expect(await placeBuilding(context, barn, { x: 0, y: 0, width: 2, length: 2 }))
                .toEqual({ ok: false, message: 'building overlaps with an existing building' });
            expect(context.store.get('playerBuildings')).toEqual([]);
            expect(emitted).toEqual([]);
            expect(populationRefreshes).toEqual([]);
        });

        it('gives a general message when the server gives no reason', async () => {
            const { context } = ready();
            stubFetch(new TypeError('network down'));
            expect(await placeBuilding(context, barn, { x: 0, y: 0, width: 2, length: 2 }))
                .toEqual({ ok: false, message: 'The building could not be placed.' });
        });
    });

    describe('removeBuilding', () => {
        it('drops the building, reloads stock and population, and says so', async () => {
            const { context, emitted, populationRefreshes } = testVillageContext({ map, playerBuildings: [placed], playerInventories: stock });
            const calls = stubFetch(
                jsonResponse({ message: 'removed' }),
                jsonResponse({ player_inventory: { player_inventories: [] } }),
            );

            expect(await removeBuilding(context, 42)).toEqual({ ok: true, value: undefined });
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/remove_player_building/42`);
            expect(context.store.get('playerBuildings')).toEqual([]);
            expect(context.store.get('playerInventories')).toEqual([]);
            expect(emitted).toEqual([['buildingRemoved', 42]]);
            expect(populationRefreshes).toEqual([7]);
        });

        it('passes on the server reason and keeps the building when removal is refused', async () => {
            const { context, emitted } = testVillageContext({ map, playerBuildings: [placed] });
            stubFetch(jsonResponse({ error: 'population still in use' }, 409));

            expect(await removeBuilding(context, 42)).toEqual({ ok: false, message: 'population still in use' });
            expect(context.store.get('playerBuildings')).toEqual([placed]);
            expect(emitted).toEqual([]);
        });
    });
});
