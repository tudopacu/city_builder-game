// Storage rules: what the player has in stock and how much room is left.
// Pure: no Phaser, no DOM, no network. The server decides; these functions
// predict its answer so the UI can show it before a request is sent.
//
// The field names follow the API (net/protocol.ts) so that the loaded data can
// be passed in as it is.

/** One item line in a storage. */
export interface StockLine {
    item_id: number;
    quantity: number;
}

/** One storage building's inventory. */
export interface Storage {
    capacity: number;
    items: StockLine[] | null;
}

/** An amount of an item that something costs, such as a construction cost. */
export interface ItemAmount {
    item_id: number;
    quantity: number;
}

export interface Shortfall {
    item_id: number;
    required: number;
    available: number;
    missing: number;
}

/**
 * How much of an item the player has across all storages. Negative lines count
 * as zero, as in consumeBuildingConstructionCosts (playerBuildingsService.go).
 */
export function quantityOf(storages: readonly Storage[], itemId: number): number {
    let quantity = 0;
    for (const storage of storages) {
        for (const line of storage.items ?? []) {
            if (line.item_id === itemId) quantity += Math.max(0, line.quantity);
        }
    }
    return quantity;
}

/**
 * Room left across all storages. Each storage counts on its own, so an
 * overfull storage does not take room from the others: the same sum the server
 * makes in CollectProduction (buildingProductionService.go).
 */
export function freeCapacity(storages: readonly Storage[]): number {
    let free = 0;
    for (const storage of storages) {
        const stored = (storage.items ?? []).reduce((total, line) => total + line.quantity, 0);
        free += Math.max(0, storage.capacity - stored);
    }
    return free;
}

/** Room still needed to store `quantity` more units. Zero when it fits. */
export function missingCapacity(storages: readonly Storage[], quantity: number): number {
    return Math.max(0, quantity - freeCapacity(storages));
}

/**
 * The items the player lacks for these costs. Costs for the same item add up
 * first, as the server does before it checks stock.
 */
export function shortfalls(costs: readonly ItemAmount[], storages: readonly Storage[]): Shortfall[] {
    const required = new Map<number, number>();
    for (const cost of costs) {
        required.set(cost.item_id, (required.get(cost.item_id) ?? 0) + cost.quantity);
    }

    const result: Shortfall[] = [];
    for (const [itemId, quantity] of required) {
        const available = quantityOf(storages, itemId);
        if (available < quantity) {
            result.push({ item_id: itemId, required: quantity, available, missing: quantity - available });
        }
    }
    return result;
}

export function canAfford(costs: readonly ItemAmount[], storages: readonly Storage[]): boolean {
    return shortfalls(costs, storages).length === 0;
}
