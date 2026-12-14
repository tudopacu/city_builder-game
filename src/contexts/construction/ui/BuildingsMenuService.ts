import Phaser from "phaser";
import {MenuView, detail, menuButton} from '../../../services/menus/MenuView';
import {canAfford, quantityOf} from "../../storage/domain/storage";
import {canSupport, populationCapacity, populationCost} from "../../population/domain/population";
import {villageStore} from "../../../application/villageStore";
import { ensurePopulationLoaded, currentPopulation } from "../../population/application/population";
import {villageEvents} from "../../../application/villageEvents";

export class BuildingsMenuService {
    private body?: HTMLElement;
    constructor(
        private scene: Phaser.Scene,
        private view: MenuView
    ) {
        villageEvents(this.scene).on('buildMenuRequested', () => {
            // If the population is unknown (failed read), try to load it again now.
            ensurePopulationLoaded(this.scene);
            this.body = this.view.open('Select a Building', () => { this.body = undefined; });
            this.showBuildingList();
        });

        // Redraw an open menu when the population changes, so its rows and labels
        // match the HUD instead of showing the balance from when it was opened.
        villageEvents(this.scene).on('populationChanged', () => {
            if (this.body) {
                this.showBuildingList();
            }
        });
    }

    private showBuildingList(): void {
        const body = this.body;
        if (!body) return;
        body.replaceChildren();

        const buildings = villageStore(this.scene).get("buildings");
        const inventories = villageStore(this.scene).get("playerInventories");
        const population = currentPopulation(this.scene);

        if (!buildings.length) detail(body, 'Failed to load buildings.', 'shortage');
        for (const building of buildings) {
            const row = menuButton(building.name, () => {
                this.view.close();
                villageEvents(this.scene).emit('placementRequested', building);
            });
            row.classList.add('village-choice');
            const capacity = populationCapacity(building);
            const cost = populationCost(building);
            const hasPopulation = canSupport(population, cost);
            row.disabled = !hasPopulation || !canAfford(building.costs || [], inventories);
            if (capacity > 0) detail(row, `Provides ${capacity} population`, 'choice-detail');
            if (cost > 0) {
                const free = !hasPopulation && population ? ` (Free: ${Math.max(0, population.available)})` : '';
                detail(row, `Uses ${cost} population${free}`, hasPopulation ? 'choice-detail' : 'shortage');
            }
            if (!building.costs?.length) detail(row, 'Costs: —', 'choice-detail');
            for (const item of building.costs || []) {
                const available = quantityOf(inventories, item.item_id);
                const missing = Math.max(0, item.quantity - available);
                detail(row, `${item.item_name}: ${item.quantity} · Available: ${available}${missing ? ` · Missing: ${missing}` : ''}`,
                    missing ? 'shortage' : 'choice-detail');
            }
            body.append(row);
        }
    }

}
