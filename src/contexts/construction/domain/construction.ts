// Construction rules: where a building may stand and what kind it is.
// Pure: no Phaser, no DOM, no network. The server decides (AddPlayerBuilding in
// city_builder-api/api/services/playerBuildingsService.go); these functions
// predict its answer so the preview can turn red and say why.

import { cells, contains, Footprint, footprintOf, GridPosition, overlaps } from '../../../shared/footprint';

/** Tile types a building may stand on. Same list as validateTerrainForBuilding. */
export const BUILDABLE_TILE_TYPES: readonly string[] = ['grass', 'dirt'];

/** The category name the server gives storage buildings. */
export const STORAGE_CATEGORY = 'Storage';

/** One terrain tile of a village map, as the API names it. */
export interface TerrainCell {
    x: number;
    y: number;
    type: string;
}

/** A building that already stands on the map. */
export interface StandingBuilding {
    id: number;
    x: number;
    y: number;
    building: { width: number; length: number };
}

export type PlacementProblem =
    | { kind: 'outside_map'; at: GridPosition }
    | { kind: 'unbuildable_tile'; at: GridPosition; tileType: string }
    | { kind: 'overlap'; buildingId: number };

/**
 * A storage building holds items. The server compares the category name
 * exactly (playerBuildingsService.go), so this does too.
 */
export function isStorage(building: { building_category: string }): boolean {
    return building.building_category === STORAGE_CATEGORY;
}

export function isBuildable(tileType: string): boolean {
    return BUILDABLE_TILE_TYPES.includes(tileType);
}

/**
 * The first reason the server would refuse a building on `footprint`, or null
 * when it would accept it. Checks in the server's order: every tile exists,
 * every tile is buildable, then overlap.
 *
 * Only the buildings in `standing` are checked for overlap. The client only
 * loads the player's own buildings, while the server checks everyone's, so a
 * null here can still be refused.
 */
export function placementProblem(
    footprint: Footprint,
    terrains: readonly TerrainCell[],
    standing: readonly StandingBuilding[],
): PlacementProblem | null {
    for (const cell of cells(footprint)) {
        const terrain = terrains.find(t => t.x === cell.x && t.y === cell.y);
        if (!terrain) {
            return { kind: 'outside_map', at: cell };
        }
        if (!isBuildable(terrain.type)) {
            return { kind: 'unbuildable_tile', at: cell, tileType: terrain.type };
        }
    }

    const blocking = standing.find(building => overlaps(footprint, footprintOf(building)));
    return blocking ? { kind: 'overlap', buildingId: blocking.id } : null;
}

/** The id of the building whose footprint covers `position`, or null when the tile is free. */
export function buildingAt(standing: readonly StandingBuilding[], position: GridPosition): number | null {
    return standing.find(building => contains(footprintOf(building), position))?.id ?? null;
}

/** A short message for the player. */
export function describePlacementProblem(problem: PlacementProblem): string {
    switch (problem.kind) {
        case 'outside_map':
            return 'The building does not fit on the map here.';
        case 'unbuildable_tile':
            return `Buildings need grass or dirt, but the tile at (${problem.at.x}, ${problem.at.y}) is ${problem.tileType}.`;
        case 'overlap':
            return 'Another building is already standing here.';
    }
}
