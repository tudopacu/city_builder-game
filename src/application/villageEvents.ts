import type { BuildingWithDetails, PlayerBuilding, Population, Terrain } from '../net/protocol';

/**
 * Every event the village scene sends, with its arguments. Phaser's own scene
 * events (such as 'shutdown') are not listed: use scene.events for those.
 */
export interface VillageEvents {
    // What the player asks for in the UI.
    buildMenuRequested: [];
    removeModeRequested: [];
    placementRequested: [building: BuildingWithDetails];
    tileClicked: [tile: Terrain];
    buildingClicked: [playerBuildingId: number];
    storageMenuRequested: [playerBuildingId: number];
    productionMenuRequested: [playerBuildingId: number];
    messageRequested: [message: string];

    // What happened in the village, after the server agreed.
    buildingPlaced: [playerBuilding: PlayerBuilding];
    buildingRemoved: [playerBuildingId: number];
    populationChanged: [population: Population | null];
    productionStarted: [playerBuildingId: number];
    productionCollected: [playerBuildingId: number];
}

export type VillageEventName = keyof VillageEvents;
export type VillageEventHandler<K extends VillageEventName> = (...args: VillageEvents[K]) => void;

type Listener = (...args: never[]) => void;

/** The part of Phaser's EventEmitter (scene.events) the bus uses. */
export interface Emitter {
    on(event: string, handler: Listener): unknown;
    once(event: string, handler: Listener): unknown;
    off(event: string, handler: Listener): unknown;
    emit(event: string, ...args: unknown[]): unknown;
}

// The emitter does not know the argument types; the bus methods check them.
function untyped<K extends VillageEventName>(handler: VillageEventHandler<K>): Listener {
    return handler as unknown as Listener;
}

/** Typed access to scene.events for the events in VillageEvents. */
export class VillageEventBus {
    constructor(private readonly emitter: Emitter) {}

    /** Listens until the returned function is called. */
    on<K extends VillageEventName>(name: K, handler: VillageEventHandler<K>): () => void {
        this.emitter.on(name, untyped(handler));
        return () => this.off(name, handler);
    }

    once<K extends VillageEventName>(name: K, handler: VillageEventHandler<K>): void {
        this.emitter.once(name, untyped(handler));
    }

    off<K extends VillageEventName>(name: K, handler: VillageEventHandler<K>): void {
        this.emitter.off(name, untyped(handler));
    }

    emit<K extends VillageEventName>(name: K, ...args: VillageEvents[K]): void {
        this.emitter.emit(name, ...args);
    }
}

const buses = new WeakMap<Emitter, VillageEventBus>();

/** The bus over a scene's events. Every caller gets the same instance. */
export function villageEvents(scene: { events: Emitter }): VillageEventBus {
    let bus = buses.get(scene.events);
    if (!bus) {
        bus = new VillageEventBus(scene.events);
        buses.set(scene.events, bus);
    }
    return bus;
}
