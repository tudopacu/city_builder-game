import type { ResearchNode } from '../../net/protocol';

// Each tier can wrap independently. Every prerequisite stays in a lower tier,
// regardless of how many cards fit side by side.
export function layoutAge(nodes: ResearchNode[]): { tiers: ResearchNode[][]; edges: [number, number][] } {
    const children = new Map<number | null, ResearchNode[]>();
    const final = nodes.find(node => node.is_final);
    const edges: [number, number][] = [];
    for (const node of nodes) {
        if (node.is_final) continue;
        const siblings = children.get(node.parent_id) ?? [];
        siblings.push(node);
        children.set(node.parent_id, siblings);
    }

    const tiers: ResearchNode[][] = [];
    let tier = children.get(null) ?? [];
    while (tier.length) {
        tiers.push(tier);
        const next: ResearchNode[] = [];
        for (const node of tier) {
            const successors = children.get(node.id) ?? [];
            for (const child of successors) {
                edges.push([node.id, child.id]);
                next.push(child);
            }
            if (!successors.length && final) edges.push([node.id, final.id]);
        }
        tier = next;
    }
    if (final) tiers.push([final]);
    return {tiers: tiers.reverse(), edges};
}
