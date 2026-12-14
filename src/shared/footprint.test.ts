import { describe, expect, it } from 'vitest';
import {
    cells,
    contains,
    footprintOf,
    footprintWithFrontCorner,
    frontCorner,
    overlaps,
} from './footprint';

describe('footprint', () => {
    it('covers x .. x+width-1 and y .. y+length-1, like the server', () => {
        expect(cells({ x: 3, y: 5, width: 2, length: 3 })).toEqual([
            { x: 3, y: 5 }, { x: 3, y: 6 }, { x: 3, y: 7 },
            { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 4, y: 7 },
        ]);
    });

    it('reads the footprint of a placed building', () => {
        expect(footprintOf({ x: 1, y: 2, building: { width: 3, length: 4 } }))
            .toEqual({ x: 1, y: 2, width: 3, length: 4 });
    });

    it('knows which positions it contains', () => {
        const footprint = { x: 3, y: 5, width: 2, length: 2 };
        expect(contains(footprint, { x: 3, y: 5 })).toBe(true);
        expect(contains(footprint, { x: 4, y: 6 })).toBe(true);
        expect(contains(footprint, { x: 5, y: 6 })).toBe(false);
        expect(contains(footprint, { x: 2, y: 5 })).toBe(false);
    });

    it('overlaps when the rectangles share a tile, the same test as checkBuildingOverlap', () => {
        const a = { x: 3, y: 3, width: 2, length: 2 };
        expect(overlaps(a, { x: 4, y: 4, width: 1, length: 1 })).toBe(true);
        expect(overlaps(a, { x: 2, y: 2, width: 2, length: 2 })).toBe(true);
        expect(overlaps(a, { x: 5, y: 3, width: 1, length: 1 })).toBe(false);
        expect(overlaps(a, { x: 3, y: 5, width: 3, length: 1 })).toBe(false);
        expect(overlaps(a, { x: 1, y: 1, width: 2, length: 2 })).toBe(false);
    });

    it('converts between the front corner and the footprint', () => {
        const footprint = footprintWithFrontCorner({ x: 6, y: 9 }, 3, 2);
        expect(footprint).toEqual({ x: 4, y: 8, width: 3, length: 2 });
        expect(frontCorner(footprint)).toEqual({ x: 6, y: 9 });
        expect(frontCorner({ x: 2, y: 2, width: 1, length: 1 })).toEqual({ x: 2, y: 2 });
    });
});
