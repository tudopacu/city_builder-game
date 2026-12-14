// Population rules: how much population a building uses or provides, and
// whether there is enough. Pure: no Phaser, no DOM, no network.

/** The population balance the server reports for one map. */
export interface PopulationBalance {
    total: number;
    used: number;
    available: number;
}

/** The population figures of a building type, as the API names them. */
export interface PopulationFigures {
    population_cost?: number;
    population_capacity?: number;
}

/** Population a building uses while it exists. Missing means none. */
export function populationCost(building: PopulationFigures): number {
    return building.population_cost ?? 0;
}

/** Population a housing building adds while it exists. Missing means none. */
export function populationCapacity(building: PopulationFigures): number {
    return building.population_capacity ?? 0;
}

/**
 * Whether the population can take on a building that uses `cost`. Mirrors
 * ensurePopulationAvailable (city_builder-api/api/services/populationService.go).
 * An unknown balance (null: not loaded or a failed read) never blocks, because
 * the server checks again anyway.
 */
export function canSupport(population: PopulationBalance | null, cost: number): boolean {
    return cost <= 0 || population === null || population.available >= cost;
}
