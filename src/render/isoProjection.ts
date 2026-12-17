import { TILE_FRAME_HEIGHT, TILE_FRAME_WIDTH } from '../constants/constants';

// The only place that converts between grid tiles (x, y) and isometric world pixels.
// Game rules work in tiles; only rendering and pointer input use pixels.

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

// Tiles are 64x64 frames with a centered 64x32 ground diamond. The map
// renderer anchors the bottom of the frame at tileToIso(x, y).
const GROUND_TOP_OFFSET = HALF_H + HALF_H / 2;

export function groundToTile(x: number, y: number): TilePoint {
    return isoToTile(x, y + GROUND_TOP_OFFSET);
}

export function buildingFootprint(x: number, y: number, width: number, length: number) {
    const corner = (tx: number, ty: number) => {
        const { isoX, isoY } = tileToIso(tx, ty);
        return {x: isoX, y: isoY - GROUND_TOP_OFFSET};
    };
    return [corner(x, y), corner(x + width, y), corner(x + width, y + length), corner(x, y + length)];
}

// The tile under a world pixel position, the inverse of tileToIso rounded down to whole tiles.
export function isoToTile(isoX: number, isoY: number): TilePoint {
    return {
        x: Math.floor((isoX / HALF_W + isoY / (HALF_H / 2)) / 2),
        y: Math.floor((isoY / (HALF_H / 2) - isoX / HALF_W) / 2),
    };
}
