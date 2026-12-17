import Phaser from "phaser";
import {BuildingWithDetails} from "../../net/protocol";
import {MenuView, detail, menuButton} from './MenuView';
import {PlayerInventory} from "../../models/PlayerInventory";
import {ItemService} from "../ItemService";
import {POPULATION_CHANGED_EVENT, PopulationService} from "../PopulationService";

import { getResearch } from '../ResearchService';

export class BuildingsMenuService {
    private body?: HTMLElement;
    private unlocked?: Set<number>;
    constructor(
        private scene: Phaser.Scene,
        private view: MenuView
    ) {
        this.scene.events.on('buildButtonClicked', () => {
            // If the population is unknown (failed read), try to load it again now.
            PopulationService.ensureLoaded(this.scene);
            this.body = this.view.open('Select a Building', () => { this.body = undefined; });
            this.unlocked = undefined;
            const body = this.body;
            detail(body, 'Loading buildings…');
            void getResearch().then(tree => {
                if (body !== this.body) return;
                this.unlocked = new Set(tree.levels.filter(l => l.level === 1).map(l => l.building_id));
                this.showBuildingList();
            }).catch(() => { if (body.isConnected) body.textContent = 'Building availability could not be loaded.'; });
        });

        // Redraw an open menu when the population changes, so its rows and labels
        // match the HUD instead of showing the balance from when it was opened.
        this.scene.events.on(POPULATION_CHANGED_EVENT, () => {
            if (this.body) {
                this.showBuildingList();
            }
        });
    }

    private showBuildingList(): void {
        const body = this.body;
        if (!body || !this.unlocked) return;
        body.replaceChildren();

        const buildings: BuildingWithDetails[] = this.scene.registry.get("buildings") || [];
        const inventories: PlayerInventory[] = this.scene.registry.get("playerInventories") || [];
        const population = PopulationService.getCurrent(this.scene);

        if (!buildings.length) detail(body, 'Failed to load buildings.', 'shortage');
        for (const building of buildings.filter(b => this.unlocked?.has(b.id))) {
            const row = menuButton(building.name, () => {
                this.view.close();
                this.scene.events.emit('startBuildingPlacementEvent', building);
            });
            row.classList.add('village-choice');
            const hasPopulation = PopulationService.hasEnoughFor(building, population);
            row.disabled = !hasPopulation || !this.canAfford(building, inventories);
            const capacity = PopulationService.getCapacity(building);
            const cost = PopulationService.getCost(building);
            if (capacity > 0) detail(row, `Provides ${capacity} population`, 'choice-detail');
            if (cost > 0) {
                const free = !hasPopulation && population ? ` (Free: ${Math.max(0, population.available)})` : '';
                detail(row, `Uses ${cost} population${free}`, hasPopulation ? 'choice-detail' : 'shortage');
            }
            if (!building.costs?.length) detail(row, 'Costs: —', 'choice-detail');
            for (const item of building.costs || []) {
                const available = ItemService.getAvailableQuantity(item.item_id, inventories);
                const missing = Math.max(0, item.quantity - available);
                detail(row, `${item.item_name}: ${item.quantity} · Available: ${available}${missing ? ` · Missing: ${missing}` : ''}`,
                    missing ? 'shortage' : 'choice-detail');
            }
            body.append(row);
        }
    }

    private canAfford(building: BuildingWithDetails, inventories: PlayerInventory[]): boolean {
        return (building.costs || []).every(cost =>
            ItemService.getAvailableQuantity(cost.item_id, inventories) >= cost.quantity,
        );
    }

}
