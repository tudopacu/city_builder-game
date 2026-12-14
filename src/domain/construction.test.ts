import { describe, expect, it } from 'vitest';
import {
    buildingAt,
    describePlacementProblem,
    isBuildable,
    isStorage,
    placementProblem,
    TerrainCell,
} from './construction';

// A 4x4 map: grass everywhere except water at (2, 1) and a rock at (3, 3).
const terrains: TerrainCell[] = [];
for (let x = 0; x < 4; x++) {
    for (let y = 0; y < 4; y++) {
        const type = x === 2 && y === 1 ? 'water' : x === 3 && y === 3 ? 'rock' : 'grass';
        terrains.push({ x, y, type });
    }
}

const hut = { id: 9, x: 0, y: 2, building: { width: 1, length: 1 } };

describe('construction rules', () => {
    it('treats only the exact Storage category as storage, like the server', () => {
        expect(isStorage({ building_category: 'Storage' })).toBe(true);
        expect(isStorage({ building_category: 'storage' })).toBe(false);
        expect(isStorage({ building_category: 'Food Storage' })).toBe(false);
        expect(isStorage({ building_category: 'Housing' })).toBe(false);
    });

    it('builds on grass and dirt only', () => {
        expect(isBuildable('grass')).toBe(true);
        expect(isBuildable('dirt')).toBe(true);
        expect(isBuildable('water')).toBe(false);
    });

    it('accepts a footprint on free buildable tiles', () => {
        expect(placementProblem({ x: 0, y: 0, width: 2, length: 2 }, terrains, [hut])).toBeNull();
    });

    it('refuses a footprint that leaves the map', () => {
        expect(placementProblem({ x: 3, y: 0, width: 2, length: 1 }, terrains, []))
            .toEqual({ kind: 'outside_map', at: { x: 4, y: 0 } });
        expect(placementProblem({ x: -1, y: 0, width: 1, length: 1 }, terrains, []))
            .toEqual({ kind: 'outside_map', at: { x: -1, y: 0 } });
    });

    it('refuses a footprint with a tile that is not grass or dirt', () => {
        expect(placementProblem({ x: 1, y: 0, width: 2, length: 2 }, terrains, []))
            .toEqual({ kind: 'unbuildable_tile', at: { x: 2, y: 1 }, tileType: 'water' });
    });

    it('refuses a footprint that overlaps a standing building', () => {
        expect(placementProblem({ x: 0, y: 1, width: 2, length: 2 }, terrains, [hut]))
            .toEqual({ kind: 'overlap', buildingId: 9 });
    });

    it('finds the building that stands on a tile', () => {
        const farm = { id: 4, x: 2, y: 2, building: { width: 2, length: 2 } };
        expect(buildingAt([hut, farm], { x: 0, y: 2 })).toBe(9);
        expect(buildingAt([hut, farm], { x: 3, y: 3 })).toBe(4);
        expect(buildingAt([hut, farm], { x: 1, y: 1 })).toBeNull();
        expect(buildingAt([], { x: 0, y: 0 })).toBeNull();
    });

    it('describes each problem for the player', () => {
        expect(describePlacementProblem({ kind: 'outside_map', at: { x: 4, y: 0 } }))
            .toBe('The building does not fit on the map here.');
        expect(describePlacementProblem({ kind: 'unbuildable_tile', at: { x: 2, y: 1 }, tileType: 'water' }))
            .toBe('Buildings need grass or dirt, but the tile at (2, 1) is water.');
        expect(describePlacementProblem({ kind: 'overlap', buildingId: 9 }))
            .toBe('Another building is already standing here.');
    });
});
