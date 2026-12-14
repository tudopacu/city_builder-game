import type {
    BuildingWithDetails,
    GameMap,
    Item,
    PlayerBuilding,
    PlayerInventory,
    Population,
    Road,
} from '../net/protocol';

/**
 * What the client knows about the open village. The server owns all of it:
 * these are copies of what it last sent, replaced after every change.
 */
export interface VillageState {
    map: GameMap | null;
    /** The building types the player can build. */
    buildings: BuildingWithDetails[];
    items: Item[];
    playerBuildings: PlayerBuilding[];
    /** One inventory per storage building. */
    playerInventories: PlayerInventory[];
    roads: Road[];
    /** Null while unknown: not loaded yet, or the last read failed. */
    population: Population | null;
}

export type VillageKey = keyof VillageState;

// What a key holds before anything was loaded. A function, so that no caller
// can share or change one empty list.
const EMPTY: { [K in VillageKey]: () => VillageState[K] } = {
    map: () => null,
    buildings: () => [],
    items: () => [],
    playerBuildings: () => [],
    playerInventories: () => [],
    roads: () => [],
    population: () => null,
};

/** The part of Phaser's DataManager (scene.registry) the store uses. */
export interface KeyValueStore {
    get(key: string): unknown;
    set(key: string, value: unknown): unknown;
}

/**
 * Typed access to the village state kept in the Phaser registry. Values are
 * replaced, never changed in place, so a listener can compare old and new.
 */
export class VillageStore {
    constructor(private readonly registry: KeyValueStore) {}

    get<K extends VillageKey>(key: K): VillageState[K] {
        const value = this.registry.get(key) as VillageState[K] | undefined;
        return value ?? EMPTY[key]();
    }

    set<K extends VillageKey>(key: K, value: VillageState[K]): void {
        this.registry.set(key, value);
    }

    update<K extends VillageKey>(key: K, change: (current: VillageState[K]) => VillageState[K]): void {
        this.set(key, change(this.get(key)));
    }
}

const stores = new WeakMap<KeyValueStore, VillageStore>();

/** The store over a scene's registry. Every caller gets the same instance. */
export function villageStore(scene: { registry: KeyValueStore }): VillageStore {
    let store = stores.get(scene.registry);
    if (!store) {
        store = new VillageStore(scene.registry);
        stores.set(scene.registry, store);
    }
    return store;
}
