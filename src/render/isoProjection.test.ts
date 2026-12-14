import { describe, expect, it } from 'vitest';
import { isoToTile, tileToIso } from './isoProjection';

describe('tileToIso', () => {
    it.each([
        [0, 0, 0, 0],
        [1, 0, 32, 16],
        [0, 1, -32, 16],
        [3, 2, 32, 80],
        [5, 5, 0, 160],
    ])('maps tile (%i, %i) to (%i, %i)', (x, y, isoX, isoY) => {
        expect(tileToIso(x, y)).toEqual({ isoX, isoY });
    });

    it('accepts fractional tiles, as used to centre the camera', () => {
        expect(tileToIso(4.5, 4.5)).toEqual({ isoX: 0, isoY: 144 });
    });
});

describe('isoToTile', () => {
    it.each([
        [0, 0], [1, 0], [0, 1], [3, 2], [7, 11], [20, 3],
    ])('is the inverse of tileToIso for tile (%i, %i)', (x, y) => {
        const { isoX, isoY } = tileToIso(x, y);
        expect(isoToTile(isoX, isoY)).toEqual({ x, y });
    });

    it('keeps points just inside a tile on that tile', () => {
        const { isoX, isoY } = tileToIso(3, 2);
        expect(isoToTile(isoX, isoY + 1)).toEqual({ x: 3, y: 2 });
        expect(isoToTile(isoX + 1, isoY + 1)).toEqual({ x: 3, y: 2 });
    });

    it('matches the formula the placement preview used before it moved here', () => {
        // The former PlayerBuildingsService.worldToTile, with HALF_W = HALF_H = 32.
        const legacy = (worldX: number, worldY: number) => ({
            x: Math.floor((worldX / 32 + worldY / 16) / 2),
            y: Math.floor((worldY / 16 - worldX / 32) / 2),
        });
        for (const [worldX, worldY] of [[0, 0], [17, 5], [-40, 90], [123.4, 456.7], [-1, -1]]) {
            expect(isoToTile(worldX, worldY)).toEqual(legacy(worldX, worldY));
        }
    });
});
