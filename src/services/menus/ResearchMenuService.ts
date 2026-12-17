import type Phaser from 'phaser';
import type { ResearchNode, ResearchTree } from '../../net/protocol';
import { send } from '../../net/http';
import { getResearch, refreshVillageStock } from '../ResearchService';
import { detail, menuButton, MenuView } from './MenuView';
import { layoutAge } from './researchLayout';

function duration(seconds: number): string {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ${seconds % 60}s`;
}

export class ResearchMenuService {
    private timer?: number;
    private resize?: ResizeObserver;

    constructor(private scene: Phaser.Scene, private view: MenuView) {}

    open(): void {
        const body = this.view.open('Research', () => this.stop());
        body.parentElement?.classList.add('research-panel');
        body.classList.add('research-scroll');
        detail(body, 'Loading research…');
        void this.load(body);
    }

    private stop(): void {
        window.clearInterval(this.timer);
        this.resize?.disconnect();
    }

    private async load(body: HTMLElement, message?: string): Promise<void> {
        this.stop();
        try {
            const tree = await getResearch();
            if (!body.isConnected) return;
            this.draw(body, tree, message);
        } catch {
            if (!body.isConnected) return;
            body.replaceChildren();
            detail(body, message || 'Research could not be loaded.', 'shortage');
            body.append(menuButton('Retry', () => void this.load(body)));
        }
    }

    private draw(body: HTMLElement, tree: ResearchTree, message?: string): void {
        body.replaceChildren();
        const canvas = document.createElement('div');
        canvas.className = 'research-tree';
        body.append(canvas);
        const cards = new Map<number, HTMLElement>();
        const edges: [number, number][] = [];
        const names = new Map(tree.nodes.map(node => [node.id, node.name]));
        const current = tree.ages.findIndex(age => age.id === tree.age_id);
        const heading = body.parentElement?.querySelector('h2');
        if (heading && current >= 0) {
            heading.textContent = 'Research';
            detail(heading, tree.ages[current].name, 'research-current-age');
        }
        const ongoing = tree.nodes.find(n => n.status === 'ongoing');
        let previousFinal: ResearchNode | undefined;
        for (const age of tree.ages.slice(0, current + 1)) {
            const nodes = tree.nodes.filter(n => n.age_id === age.id);
            const layout = layoutAge(nodes);
            const group = document.createElement('section');
            group.className = 'research-age';
            const title = document.createElement('h3');
            title.textContent = age.name;
            group.append(title);
            const grid = document.createElement('div');
            grid.className = 'research-grid';
            group.append(grid);
            canvas.prepend(group);
            edges.push(...layout.edges);
            for (const tier of layout.tiers) {
                const row = document.createElement('div');
                row.className = 'research-tier';
                grid.append(row);
                for (const node of tier) {
                    if (previousFinal && !node.is_final && node.parent_id === null) edges.push([previousFinal.id, node.id]);
                    const parentName = node.parent_id === null ? undefined : names.get(node.parent_id);
                    const card = this.card(body, tree, node, Boolean(ongoing), parentName);
                    row.append(card);
                    cards.set(node.id, card);
                }
            }
            previousFinal = nodes.find(n => n.is_final);
        }
        if (message) {
            const alert = detail(body, message, 'research-message shortage');
            alert.setAttribute('role', 'alert');
        }
        const target = ongoing || tree.nodes.find(n => n.age_id === tree.age_id && n.status === 'available') ||
            tree.nodes.filter(n => n.status === 'completed').sort((a,b) => (b.finishes_at || 0) - (a.finishes_at || 0))[0];
        if (!cards.size) detail(canvas, 'No research has been configured for this age.');
        this.resize = new ResizeObserver(() => this.connect(canvas, cards, edges));
        this.resize.observe(canvas);
        this.connect(canvas, cards, edges);
        if (target) {
            const card = cards.get(target.id);
            card?.scrollIntoView({block: 'center', inline: 'nearest'});
            card?.focus({preventScroll: true});
        }
        if (ongoing?.finishes_at) {
            const deadline = performance.now() + (ongoing.finishes_at - tree.server_time) * 1000;
            const label = cards.get(ongoing.id)?.querySelector('.research-status');
            const tick = () => {
                const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
                if (label) label.textContent = `In progress · ${duration(remaining)} left`;
                if (remaining === 0) void this.load(body);
            };
            this.timer = window.setInterval(tick, 1000);
            tick();
        }
    }

    private card(body: HTMLElement, tree: ResearchTree, node: ResearchNode, busy: boolean, parentName?: string): HTMLElement {
        const card = document.createElement('article');
        card.className = `research-card research-${node.status}`;
        if (node.is_final) card.classList.add('research-final');
        card.tabIndex = -1;
        const statuses = {locked: 'Locked', available: 'Available', completed: 'Completed', ongoing: 'In progress'};
        detail(card, statuses[node.status], 'research-status');
        const name = document.createElement('h4');
        name.textContent = node.name;
        card.append(name);
        detail(card, `${node.is_final ? 'Advance to' : 'Unlocks'} ${node.reward}`, 'research-reward');
        if (parentName) detail(card, `Requires ${parentName}`, 'research-prerequisite choice-detail');
        const costs = node.costs ?? [{item_id: node.cost_item_id, item_name: node.cost_name, quantity: node.cost_quantity}];
        if (node.status !== 'completed') {
            const materials = costs.map(cost => `${cost.quantity} × ${cost.item_name}`).join(', ');
            detail(card, materials, 'choice-detail');
            detail(card, duration(node.duration_seconds), 'choice-detail');
        }
        if (node.is_final && node.status === 'locked') detail(card, 'Complete every branch in this age.', 'choice-detail');
        if (node.status === 'available') {
            const missing = costs.filter(cost => (tree.stock[cost.item_id] ?? 0) < cost.quantity);
            const start = menuButton('Start research', async () => {
                body.querySelectorAll<HTMLButtonElement>('.research-card button').forEach(button => { button.disabled = true; });
                let message: string | undefined;
                try {
                    await send('POST', `/game/research/${node.id}`);
                    await refreshVillageStock(this.scene);
                } catch (error) {
                    message = error instanceof Error ? error.message : 'Unable to start research.';
                }
                if (body.isConnected) await this.load(body, message);
            });
            start.disabled = busy || costs.length === 0 || missing.length > 0;
            for (const cost of missing) {
                detail(card, `Need ${cost.quantity - (tree.stock[cost.item_id] ?? 0)} more ${cost.item_name}`, 'shortage');
            }
            card.append(start);
        }
        return card;
    }

    private connect(canvas: HTMLElement, cards: Map<number, HTMLElement>, edges: [number, number][]): void {
        canvas.querySelector('.research-lines')?.remove();
        const lines = document.createElement('div');
        lines.className = 'research-lines';
        lines.setAttribute('aria-hidden', 'true');
        const origin = canvas.getBoundingClientRect();
        const bounds = new Map(Array.from(cards, ([id, card]) => [id, card.getBoundingClientRect()]));
        const rowGap = parseFloat(getComputedStyle(canvas).getPropertyValue('--research-row-gap'));
        for (const [from, to] of edges) {
            const lower = bounds.get(from);
            const upper = bounds.get(to);
            if (!lower || !upper) continue;
            const x1 = lower.left + lower.width / 2 - origin.left;
            const x2 = upper.left + upper.width / 2 - origin.left;
            const y1 = lower.top - origin.top;
            const y2 = upper.bottom - origin.top;
            let bends: number[][];
            if (y1 - y2 <= rowGap + 1) {
                const middle = (y1 + y2) / 2;
                bends = [[x1, middle], [x2, middle]];
            } else {
                // Skipped rows stay readable: take long connections around the cards.
                const rail = cards.get(to)?.classList.contains('research-final') ? origin.width - 4 : 2;
                bends = [[x1, y1 - 8], [rail, y1 - 8], [rail, y2 + 8], [x2, y2 + 8]];
            }
            const points = [[x1, y1], ...bends, [x2, y2]];
            for (let i = 1; i < points.length; i++) {
                const [x, y] = points[i - 1];
                const [nextX, nextY] = points[i];
                const line = document.createElement('i');
                Object.assign(line.style, {
                    left: Math.min(x, nextX) + 'px', top: Math.min(y, nextY) + 'px',
                    width: Math.abs(x - nextX) + 2 + 'px', height: Math.abs(y - nextY) + 2 + 'px',
                });
                lines.append(line);
            }
        }
        canvas.prepend(lines);
    }
}
