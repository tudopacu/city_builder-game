import { describe, expect, it } from 'vitest';
import { canAfford, freeCapacity, missingCapacity, quantityOf, shortfalls } from './storage';

const storages = [
    { capacity: 50, items: [{ item_id: 7, quantity: 5 }, { item_id: 8, quantity: 10 }] },
    { capacity: 20, items: [{ item_id: 7, quantity: 3 }] },
];

describe('storage rules', () => {
    it('adds up the quantity of an item across all storages', () => {
        expect(quantityOf(storages, 7)).toBe(8);
        expect(quantityOf(storages, 8)).toBe(10);
        expect(quantityOf(storages, 9)).toBe(0);
        expect(quantityOf([{ capacity: 5, items: null }], 7)).toBe(0);
    });

    it('counts negative stock lines as zero, like the server', () => {
        expect(quantityOf([{ capacity: 5, items: [{ item_id: 7, quantity: -4 }, { item_id: 7, quantity: 2 }] }], 7))
            .toBe(2);
    });

    it('computes the free capacity per storage, never below zero', () => {
        expect(freeCapacity(storages)).toBe(70 - 18);
        expect(freeCapacity([])).toBe(0);
        // An overfull storage does not use up room in another storage.
        expect(freeCapacity([
            { capacity: 5, items: [{ item_id: 7, quantity: 9 }] },
            { capacity: 10, items: [] },
        ])).toBe(10);
    });

    it('says how much room is missing to store a quantity', () => {
        expect(missingCapacity(storages, 52)).toBe(0);
        expect(missingCapacity(storages, 55)).toBe(3);
    });

    it('lists what is missing for a set of costs, adding up costs for the same item', () => {
        expect(shortfalls([{ item_id: 7, quantity: 5 }, { item_id: 8, quantity: 10 }], storages)).toEqual([]);
        expect(shortfalls([{ item_id: 7, quantity: 5 }, { item_id: 7, quantity: 5 }, { item_id: 9, quantity: 1 }], storages))
            .toEqual([
                { item_id: 7, required: 10, available: 8, missing: 2 },
                { item_id: 9, required: 1, available: 0, missing: 1 },
            ]);
    });

    it('can afford a cost only when every item is in stock', () => {
        expect(canAfford([], [])).toBe(true);
        expect(canAfford([{ item_id: 7, quantity: 8 }], storages)).toBe(true);
        expect(canAfford([{ item_id: 7, quantity: 9 }], storages)).toBe(false);
    });
});
