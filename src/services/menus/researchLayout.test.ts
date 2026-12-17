import { describe, expect, it } from 'vitest';
import type { ResearchNode } from '../../net/protocol';
import { layoutAge } from './researchLayout';

function study(id: number, parent_id: number | null, is_final = false): ResearchNode {
    return {id, parent_id, is_final, age_id: 1, name: String(id), reward: 'Flint', cost_item_id: 1,
        cost_name: 'Reeds', cost_quantity: 1, duration_seconds: 30, status: 'locked'};
}

describe('research layout', () => {
    it('places each child above its prerequisite and connects every leaf to the age final', () => {
        const {tiers, edges} = layoutAge([
            study(8, null, true), study(2, 1), study(3, 1), study(4, 1), study(5, 2), study(1, null),
        ]);
        expect(tiers.map(tier => tier.map(n => n.id))).toEqual([[8], [5], [2, 3, 4], [1]]);
        expect(edges).toHaveLength(7);
        const row = (id: number) => tiers.findIndex(tier => tier.some(node => node.id === id));
        for (const [from, to] of edges) expect(row(to)).toBeLessThan(row(from));
        expect(edges.filter(([,to]) => to === 8).map(([from]) => from).sort()).toEqual([3,4,5]);
    });

    it('keeps siblings together when multiple roots share a tier', () => {
        const {tiers} = layoutAge([study(1,null), study(2,null), study(3,2), study(4,1), study(5,2), study(6,1)]);
        expect(tiers.map(tier => tier.map(n => n.id))).toEqual([[4,6,3,5], [1,2]]);
    });
});
