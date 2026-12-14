// The only place that converts between grid tiles (x, y) and isometric world pixels.
// Game rules work in tiles; only rendering and pointer input use pixels.

/** Size of one frame in a map's tile sheet, in pixels. */
export const TILE_FRAME_WIDTH = 64;
export const TILE_FRAME_HEIGHT = 64;

const HALF_W = TILE_FRAME_WIDTH / 2;
const HALF_H = TILE_FRAME_HEIGHT / 2;

export interface IsoPoint {
    isoX: number;
    isoY: number;
}

export interface TilePoint {
    x: number;
    y: number;
}

// World pixel position of a tile. Fractional tiles are allowed, for example to centre the camera.
export function tileToIso(x: number, y: number): IsoPoint {
    return {
        isoX: (x - y) * HALF_W,
        isoY: (x + y) * HALF_H / 2,
    };
}

// The tile under a world pixel position, the inverse of tileToIso rounded down to whole tiles.
export function isoToTile(isoX: number, isoY: number): TilePoint {
    return {
        x: Math.floor((isoX / HALF_W + isoY / (HALF_H / 2)) / 2),
        y: Math.floor((isoY / (HALF_H / 2) - isoX / HALF_W) / 2),
    };
}
