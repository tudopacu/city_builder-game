// Wire types of the game API (city_builder-api), exactly as the server sends them.
//
// Each type names the Go struct or handler it mirrors, so a change on one side is easy to
// find on the other: change both in the same commit. Field names stay snake_case, as on the
// wire. Go pointers with `omitempty` are optional here, pointers without it are `| null`.
// Responses are not validated at runtime: the backend is trusted to send these shapes.

// ---- Player -------------------------------------------------------------------------------

/** Go: dto.Player (api/dto/player.go) */
export interface Player {
    id: number;
    username: string;
}

/** Go: responses.PlayerByCookieResponse. GET /game/get_player */
export interface PlayerByCookieResponse {
    player?: Player;
    error?: string;
}

// ---- Buildings ----------------------------------------------------------------------------

/** Go: dto.Building (api/dto/building.go) */
export interface Building {
    id: number;
    name: string;
    image_url?: string;
    description: string;
    width: number;
    length: number;
    building_category: string;
}

/** Go: dto.BuildingCost (api/dto/buildingWithDetails.go) */
export interface BuildingCost {
    item_id: number;
    item_name: string;
    quantity: number;
}

/** Go: dto.BuildingProductionItem (api/dto/buildingWithDetails.go) */
export interface BuildingProductionItem {
    building_production_id: number;
    item_id: number;
    item_name: string;
    quantity: number;
    production_time_seconds: number;
}

/** Go: dto.BuildingWithDetails (api/dto/buildingWithDetails.go). Values are for level 1. */
export interface BuildingWithDetails {
    level_images?: { level: number; image_url: string }[];
    id: number;
    name: string;
    image_url?: string;
    description: string;
    width: number;
    length: number;
    building_category: string;
    /** Population a housing building adds while it exists. */
    population_capacity: number;
    /** Population a building uses while it exists. */
    population_cost: number;
    costs: BuildingCost[];
    productions: BuildingProductionItem[];
}

/** GET /game/buildings (controllers/buildingsController.go) */
export interface GetBuildingsResponse {
    buildings: BuildingWithDetails[];
}

// ---- Player buildings and production ------------------------------------------------------

/** The ENUM of player_building_productions.status. The Go DTO carries it as a string. */
export type ProductionStatus = 'PENDING' | 'DONE' | 'COLLECTED';

/** Go: dto.BuildingCurrentProduction (api/dto/buildingCurrentProduction.go) */
export interface BuildingCurrentProduction {
    id: number;
    /** RFC 3339 time at which the production is ready to collect. */
    end_time: string;
    status: ProductionStatus;
    building_production_id: number;
    item_name: string;
    quantity: number;
}

/** Go: dto.PlayerBuilding (api/dto/playerBuilding.go) */
export interface BuildingUpgrade {
    level: number;
    /** Unix milliseconds on the server clock. */
    finishes_at: number;
    server_time: number;
}

export interface PlayerBuilding {
    upgrade?: BuildingUpgrade;
    id: number;
    building: Building;
    level: number;
    x: number;
    y: number;
    building_current_production: BuildingCurrentProduction | null;
}

/** GET /game/get_player_buildings/:map_id (controllers/playerBuildingsController.go) */
export interface GetPlayerBuildingsResponse {
    player_buildings: PlayerBuilding[];
}

/** Go: requests.AddBuildingRequest. POST /game/add_building */
export interface AddBuildingRequest {
    building_id: number;
    map_id: number;
    x: number;
    y: number;
}

/** Go: responses.AddPlayerBuildingResponse. POST /game/add_building, 201 on success */
export interface AddPlayerBuildingResponse {
    player_building?: PlayerBuilding;
    error?: string;
}

/** Go: responses.StartProductionResponse. POST /game/start_production/:player_building_id/:building_production_id */
export interface StartProductionResponse {
    building_current_production: BuildingCurrentProduction | null;
    current_timestamp: string;
}

/**
 * Body of a refused request: gin.H{"error": ...}. Usually a readable string; a few handlers
 * (GetPlayerBuildings) send an error object instead.
 */
export interface ErrorResponse {
    error?: unknown;
}

// ---- Items and storage --------------------------------------------------------------------

/** Go: dto.Item (api/dto/item.go) */
export interface Item {
    id: number;
    name: string;
    description?: string;
    type: string;
    image_url?: string;
    is_tradeable: boolean;
}

/** GET /game/items (controllers/itemsController.go) */
export interface GetItemsResponse {
    items: Item[];
}

/** Go: dto.PlayerInventoryItem (api/dto/playerInventoryItem.go) */
export interface PlayerInventoryItem {
    id: number;
    item_id: number;
    quantity: number;
}

/** Go: dto.PlayerInventory (api/dto/playerInventory.go). One per storage building. */
export interface PlayerInventory {
    id: number;
    player_building_id: number;
    items: PlayerInventoryItem[];
    capacity: number;
}

/** Go: responses.PlayerInventoryResponse */
export interface PlayerInventoryResponse {
    player_inventories: PlayerInventory[];
    total_quantity: number;
    total_capacity: number;
}

/** GET /game/get_player_inventories/:map_id (controllers/playerInventoryController.go) */
export interface GetPlayerInventoriesResponse {
    player_inventory: PlayerInventoryResponse;
}

// ---- Population ---------------------------------------------------------------------------

/** Go: dto.Population (api/dto/population.go) */
export interface Population {
    /** Provided by housing buildings. */
    total: number;
    /** Used by the buildings that exist. */
    used: number;
    /** Left over for new buildings. */
    available: number;
}

/** GET /game/get_player_population/:map_id */
export interface GetPopulationResponse {
    population: Population;
}

// ---- Maps and the World Atlas -------------------------------------------------------------

/** Go: dto.Terrain (api/dto/terrain.go). One placed tile of a village map. */
export interface Terrain {
    tile_id: number;
    x: number;
    y: number;
    type: string;
    walkable: boolean;
    /** Frame of the tile in the map's sprite sheet. */
    set_x: number;
    set_y: number;
}

/** Go: dto.Map (api/dto/map.go). Named GameMap because Map is a JavaScript built-in. */
export interface GameMap {
    id: number;
    name: string;
    image_url?: string;
    width: number;
    length: number;
    terrains: Terrain[];
}

/** GET /game/map/:id */
export interface GetMapResponse {
    map: GameMap;
}

/** Go: dto.MapSummary (api/dto/map.go) */
export interface MapSummary {
    id: number;
    name: string;
}

/** GET /maps/first. `map` is null when there are no maps. */
export interface GetFirstMapResponse {
    map: MapSummary | null;
}

/** Go: dto.AtlasMarker (api/dto/map.go). A village placed on the World Atlas. */
export interface AtlasMarker {
    id: number;
    name: string;
    atlas_longitude: number;
    atlas_latitude: number;
    icon_url?: string;
}

/** GET /maps/atlas */
export interface GetAtlasMarkersResponse {
    maps: AtlasMarker[];
}

/** Go: dto.ContinentAccess (api/dto/map.go). A gated continent of the World Atlas. */
export interface ContinentAccess {
    continent: string;
    required_age: string;
    unlocked: boolean;
}

/** GET /maps/continents */
export interface GetContinentAccessResponse {
    continents: ContinentAccess[];
}

// ---- Roads --------------------------------------------------------------------------------

/** Go: dto.Intersection (api/dto/road.go) */
export interface Intersection {
    id: number;
    x: number;
    y: number;
}

/** Go: dto.RoadType (api/dto/road.go) */
export interface RoadType {
    id: number;
    type: string;
    image_url?: string;
}

/** Go: dto.Road (api/dto/road.go) */
export interface Road {
    id: number;
    start_intersection: Intersection;
    end_intersection: Intersection;
    road_type: RoadType;
}

/** GET /game/roads/:map_id */
export interface GetRoadsResponse {
    roads: Road[];
}

// GET /game/research. Unix timestamps are in seconds, using the server clock.
export interface ResearchMaterial {
    item_id: number;
    item_name: string;
    quantity: number;
}

export interface ResearchNode {
    id: number;
    age_id: number;
    parent_id: number | null;
    name: string;
    is_final: boolean;
    reward: string;
    costs?: ResearchMaterial[];
    cost_item_id: number;
    cost_name: string;
    cost_quantity: number;
    duration_seconds: number;
    status: 'locked' | 'available' | 'ongoing' | 'completed';
    finishes_at?: number;
}

export interface ResearchTree {
    age_id: number;
    server_time: number;
    ages: { id: number; name: string }[];
    nodes: ResearchNode[];
    levels: {
        id: number;
        building_id: number;
        level: number;
        duration_seconds?: number;
        costs?: ResearchMaterial[];
        outputs?: Record<number, number> | null;
    }[];
    items: number[];
    stock: Record<number, number>;
}
