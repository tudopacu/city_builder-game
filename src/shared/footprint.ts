// Grid positions and building footprints. Pure: no Phaser, no DOM, no network.

/** A tile position on a village map, in tile units. */
export interface GridPosition {
    x: number;
    y: number;
}

/**
 * The tiles a building covers. `x, y` is the corner with the smallest
 * coordinates; the building covers `x .. x + width - 1` and `y .. y + length - 1`.
 *
 * Mirrors the server: buildCoordinatesList and checkBuildingOverlap in
 * city_builder-api/api/services/playerBuildingsService.go.
 */
export interface Footprint {
    x: number;
    y: number;
    width: number;
    length: number;
}

/** Anything placed on the map with a size, such as a player building. */
export interface Placed {
    x: number;
    y: number;
    building: { width: number; length: number };
}

export function footprintOf(placed: Placed): Footprint {
    return { x: placed.x, y: placed.y, width: placed.building.width, length: placed.building.length };
}

export function cells(footprint: Footprint): GridPosition[] {
    const result: GridPosition[] = [];
    for (let x = footprint.x; x < footprint.x + footprint.width; x++) {
        for (let y = footprint.y; y < footprint.y + footprint.length; y++) {
            result.push({ x, y });
        }
    }
    return result;
}

export function contains(footprint: Footprint, position: GridPosition): boolean {
    return position.x >= footprint.x && position.x < footprint.x + footprint.width
        && position.y >= footprint.y && position.y < footprint.y + footprint.length;
}

export function overlaps(a: Footprint, b: Footprint): boolean {
    return a.x < b.x + b.width && b.x < a.x + a.width
        && a.y < b.y + b.length && b.y < a.y + a.length;
}

/**
 * The tile nearest the viewer: the largest x and y. A building sprite stands on
 * the bottom corner of this tile, so the sprite covers the whole footprint.
 */
export function frontCorner(footprint: Footprint): GridPosition {
    return { x: footprint.x + footprint.width - 1, y: footprint.y + footprint.length - 1 };
}

/** The footprint whose front corner is `front`: used when the cursor marks where the sprite stands. */
export function footprintWithFrontCorner(front: GridPosition, width: number, length: number): Footprint {
    return { x: front.x - width + 1, y: front.y - length + 1, width, length };
}
