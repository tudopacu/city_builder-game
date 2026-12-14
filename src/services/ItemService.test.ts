import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../configuration';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../testing/fetchStub';
import { ItemService } from './ItemService';

const inventories = [
    { id: 1, player_building_id: 10, capacity: 50, items: [{ id: 1, item_id: 7, quantity: 5 }, { id: 2, item_id: 8, quantity: 10 }] },
    { id: 2, player_building_id: 11, capacity: 20, items: [{ id: 3, item_id: 7, quantity: 3 }] },
];

describe('ItemService', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('loads items with the session cookie', async () => {
        const items = [{ id: 7, name: 'Wood', type: 'resource', is_tradeable: true }];
        const calls = stubFetch(jsonResponse({ items }));

        expect(await ItemService.getItems()).toEqual(items);
        expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/items`);
        expect(calls[0].init?.credentials).toBe('include');
    });

    it('returns no items when the request fails', async () => {
        stubFetch(jsonResponse({ error: 'boom' }, 500));
        expect(await ItemService.getItems()).toEqual([]);

        stubFetch(new TypeError('network down'));
        expect(await ItemService.getItems()).toEqual([]);
    });

    it('loads the player inventories of a map', async () => {
        const calls = stubFetch(jsonResponse({
            player_inventory: { player_inventories: inventories, total_quantity: 18, total_capacity: 70 },
        }));

        expect(await ItemService.getPlayerInventories(4)).toEqual(inventories);
        expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/get_player_inventories/4`);
        expect(calls[0].init?.credentials).toBe('include');
    });

    it('returns no inventories when the request fails or the envelope is missing', async () => {
        stubFetch(jsonResponse({ error: 'boom' }, 500));
        expect(await ItemService.getPlayerInventories(4)).toEqual([]);

        stubFetch(jsonResponse({}));
        expect(await ItemService.getPlayerInventories(4)).toEqual([]);
    });

    it('adds up the quantity of an item across all inventories', () => {
        expect(ItemService.getAvailableQuantity(7, inventories)).toBe(8);
        expect(ItemService.getAvailableQuantity(8, inventories)).toBe(10);
        expect(ItemService.getAvailableQuantity(9, inventories)).toBe(0);
    });

    it('computes the free capacity across all inventories, never below zero', () => {
        expect(ItemService.getAvailableCapacity(inventories)).toBe(70 - 18);
        expect(ItemService.getAvailableCapacity([
            { id: 1, player_building_id: 10, capacity: 5, items: [{ id: 1, item_id: 7, quantity: 9 }] },
        ])).toBe(0);
        expect(ItemService.getAvailableCapacity([])).toBe(0);
    });
});
