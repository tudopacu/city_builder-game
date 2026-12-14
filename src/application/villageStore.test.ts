import { describe, expect, it } from 'vitest';
import { villageStore, VillageStore } from './villageStore';

function registry() {
    const values = new Map<string, unknown>();
    return {
        values,
        get: (key: string) => values.get(key),
        set: (key: string, value: unknown) => values.set(key, value),
    };
}

describe('VillageStore', () => {
    it('gives an empty value for keys that were never loaded', () => {
        const store = new VillageStore(registry());
        expect(store.get('map')).toBeNull();
        expect(store.get('population')).toBeNull();
        expect(store.get('playerBuildings')).toEqual([]);
        expect(store.get('roads')).toEqual([]);
    });

    it('never hands out the same empty list twice', () => {
        const store = new VillageStore(registry());
        const first = store.get('playerBuildings');
        first.push({ id: 1, building: { id: 1, name: 'Hut', description: '', width: 1, length: 1, building_category: '' }, level: 1, x: 0, y: 0, building_current_production: null });
        expect(store.get('playerBuildings')).toEqual([]);
    });

    it('keeps values in the registry under the same keys as before', () => {
        const backing = registry();
        const store = new VillageStore(backing);
        store.set('population', { total: 5, used: 2, available: 3 });
        expect(backing.values.get('population')).toEqual({ total: 5, used: 2, available: 3 });
        expect(store.get('population')).toEqual({ total: 5, used: 2, available: 3 });
    });

    it('replaces a value through update', () => {
        const backing = registry();
        const store = new VillageStore(backing);
        const before = [{ id: 1, player_building_id: 3, capacity: 10, items: [] }];
        store.set('playerInventories', before);
        store.update('playerInventories', inventories => inventories.filter(inventory => inventory.id !== 1));
        expect(store.get('playerInventories')).toEqual([]);
        expect(before).toHaveLength(1);
    });

    it('returns one store per registry', () => {
        const scene = { registry: registry() };
        expect(villageStore(scene)).toBe(villageStore(scene));
        expect(villageStore({ registry: registry() })).not.toBe(villageStore(scene));
    });
});
