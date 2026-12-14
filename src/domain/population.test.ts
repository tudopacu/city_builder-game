import { describe, expect, it } from 'vitest';
import { canSupport, populationCapacity, populationCost } from './population';

describe('population rules', () => {
    it('reads the population a building uses and provides, missing means none', () => {
        expect(populationCost({ population_cost: 3 })).toBe(3);
        expect(populationCapacity({ population_capacity: 5 })).toBe(5);
        expect(populationCost({})).toBe(0);
        expect(populationCapacity({})).toBe(0);
    });

    it('supports a building when its cost fits, it costs nothing, or the population is unknown', () => {
        const population = { total: 10, used: 7, available: 3 };
        expect(canSupport(population, 3)).toBe(true);
        expect(canSupport(population, 4)).toBe(false);
        expect(canSupport({ total: 0, used: 0, available: 0 }, 0)).toBe(true);
        expect(canSupport(null, 4)).toBe(true);
    });
});
