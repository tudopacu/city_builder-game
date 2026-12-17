import { formatDuration } from '../duration';
import Phaser from 'phaser';
import { GameMap } from '../../models/GameMap';
import { PlayerInventory } from '../../models/PlayerInventory';
import { BuildingCurrentProduction, PlayerBuilding } from '../../models/PlayerBuilding';
import { BuildingProductionItem, BuildingWithDetails, Item } from '../../net/protocol';
import { MenuView, menuButton, detail, itemDetail } from './MenuView';
import { BuildingService } from '../BuildingService';
import { ItemService } from '../ItemService';

import { addUpgradeAction, showUpgradeProgress } from '../BuildingUpgradeService';
import { getResearch } from '../ResearchService';

export class ProductionMenuService {
    private productionTimer: Phaser.Time.TimerEvent | null = null;
    private collectingProduction = false;

    constructor(
        private scene: Phaser.Scene,
        private view: MenuView,
    ) {
        this.scene.events.on('buildingProductionClicked', (playerBuildingId: number) => {
            void this.showProductionMenu(playerBuildingId);
        });
    }

    private async showProductionMenu(playerBuildingId: number): Promise<void> {

        const playerBuildings: PlayerBuilding[] = this.scene.registry.get('playerBuildings') || [];
        const buildings: BuildingWithDetails[] = this.scene.registry.get('buildings') || [];
        const playerBuilding = playerBuildings.find(building => building.id === playerBuildingId);
        const reopen = () => void this.showProductionMenu(playerBuildingId);
        if (playerBuilding?.upgrade) {
            showUpgradeProgress(this.scene, this.view, playerBuilding, reopen);
            return;
        }
        const currentProduction = playerBuilding?.building_current_production;
        if (currentProduction) {
            this.showCurrentProduction(currentProduction, playerBuildingId);
            return;
        }

        const items: Item[] = this.scene.registry.get('items') || [];
        const buildingId = playerBuilding?.building?.id;
        const building = buildings.find(candidate => candidate.id === buildingId);
        const body = this.view.open('Building Production');
        const loading = detail(body, 'Loading production…');
        const tree = await getResearch().catch(() => null);
        if (!body.isConnected) return;
        loading.remove();
        if (!tree) { detail(body, 'Production availability could not be loaded.', 'shortage'); return; }
        if (playerBuilding) addUpgradeAction(this.scene, body, playerBuilding, tree, reopen);
        const level = tree.levels.find(l => l.building_id === buildingId && l.level === playerBuilding?.level);
        const outputs = level?.outputs;
        const productions = (building?.productions || []).filter(p => tree.items.includes(p.item_id))
            .flatMap(p => {
                if (!outputs) return [p];
                const quantity = outputs[p.building_production_id];
                return quantity > 0 ? [{...p, quantity}] : [];
            });
        if (!productions.length) detail(body, 'No productions available.');
        for (const production of productions) {
            const row = menuButton('', async () => {
                row.disabled = true;
                try {
                    const started = await this.startProduction(production, playerBuildingId);
                    if (started && body.isConnected) this.view.close();
                } finally {
                    row.disabled = false;
                }
            });
            row.classList.add('village-choice');
            itemDetail(row, items.find(item => item.id === production.item_id), `${production.item_name} × ${production.quantity}`);
            detail(row, `Production time: ${production.production_time_seconds}s`, 'choice-detail');
            body.append(row);
        }
    }

    private showCurrentProduction(production: BuildingCurrentProduction, playerBuildingId: number): void {
        const body = this.view.open('Current Production', () => {
            this.productionTimer?.remove(false);
            this.productionTimer = null;
        });
        const owned = (this.scene.registry.get('playerBuildings') as PlayerBuilding[]).find(b => b.id === playerBuildingId);
        if (owned) {
            void getResearch().then(tree => {
                if (body.isConnected) addUpgradeAction(this.scene, body, owned, tree, () => void this.showProductionMenu(playerBuildingId));
            }).catch(() => { /* Production stays usable if upgrade information is unavailable. */ });
        }
        const done = production.status.toLowerCase() === 'done';
        const missingSpace = done ? this.getMissingStorageSpace(production) : 0;
        const insufficientSpace = missingSpace > 0;

        const buildings: BuildingWithDetails[] = this.scene.registry.get('buildings') || [];
        const recipe = buildings.find(b => b.id === owned?.building.id)?.productions?.find(
            p => p.building_production_id === production.building_production_id);
        const items: Item[] = this.scene.registry.get('items') || [];
        itemDetail(body, items.find(item => item.id === recipe?.item_id), `${production.item_name} × ${production.quantity}`);
        detail(body, `Status: ${production.status}`, 'choice-detail');
        if (done) {
            if (insufficientSpace) {
                detail(body, `Not enough space in the storage. Missing ${missingSpace} ${missingSpace === 1 ? 'unit' : 'units'} of space.`, 'shortage');
            } else {
                body.append(menuButton('Collect', () => void this.collectProduction(production, playerBuildingId, body), true));
            }
            return;
        }

        const timer = detail(body, '', 'choice-detail');
        let timeLeft = this.getTimeLeftSeconds(production);
        if (timeLeft <= 0) {
            this.markProductionDone(production, playerBuildingId);
            return;
        }

        const updateTimer = (): void => {
            timer.textContent = `Time left: ${formatDuration(timeLeft)}`;
        };
        updateTimer();
        this.productionTimer = this.scene.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
                timeLeft = Math.max(0, timeLeft - 1);
                if (timeLeft === 0) {
                    this.markProductionDone(production, playerBuildingId);
                    return;
                }
                updateTimer();
            },
        });
    }

    private markProductionDone(production: BuildingCurrentProduction, playerBuildingId: number): void {
        const completedProduction: BuildingCurrentProduction = {
            ...production,
            status: 'DONE',
        };
        const playerBuildings: PlayerBuilding[] = this.scene.registry.get('playerBuildings') || [];
        this.scene.registry.set('playerBuildings', playerBuildings.map(playerBuilding =>
            playerBuilding.id === playerBuildingId
                ? { ...playerBuilding, building_current_production: completedProduction }
                : playerBuilding,
        ));
        this.scene.events.emit('productionUpdated', playerBuildingId);

        this.showCurrentProduction(completedProduction, playerBuildingId);
    }

    private async startProduction(production: BuildingProductionItem, playerBuildingId: number): Promise<boolean> {
        const currentProduction = await BuildingService.startProduction(
            playerBuildingId,
            production.building_production_id,
        );
        if (currentProduction) {
            const playerBuildings: PlayerBuilding[] = this.scene.registry.get('playerBuildings') || [];
            this.scene.registry.set('playerBuildings', playerBuildings.map(playerBuilding =>
                playerBuilding.id === playerBuildingId
                    ? { ...playerBuilding, building_current_production: currentProduction }
                    : playerBuilding,
            ));
            this.scene.events.emit('productionUpdated', playerBuildingId);
            return true;
        }
        return false;
    }

    private async collectProduction(production: BuildingCurrentProduction, playerBuildingId: number, body: HTMLElement): Promise<void> {
        if (this.collectingProduction || production.status.toLowerCase() !== 'done') {
            return;
        }
        if (this.getMissingStorageSpace(production) > 0) {
            this.showCurrentProduction(production, playerBuildingId);
            return;
        }

        this.collectingProduction = true;
        try {
            const success = await BuildingService.collectProduction(
                playerBuildingId,
                production.building_production_id,
            );
            if (success) {
                const map: GameMap | undefined = this.scene.registry.get('map');
                if (map) {
                    this.scene.registry.set('playerInventories',
                        await ItemService.getPlayerInventories(map.id));
                }
                const playerBuildings: PlayerBuilding[] = this.scene.registry.get('playerBuildings') || [];
                this.scene.registry.set('playerBuildings', playerBuildings.map(playerBuilding =>
                    playerBuilding.id === playerBuildingId
                        ? { ...playerBuilding, building_current_production: null }
                        : playerBuilding,
                ));
                this.scene.events.emit('productionCollected', playerBuildingId);
                if (body.isConnected) this.view.close();
            }
        } finally {
            this.collectingProduction = false;
        }
    }

    private getMissingStorageSpace(production: BuildingCurrentProduction): number {
        const inventories: PlayerInventory[] = this.scene.registry.get('playerInventories') || [];
        return Math.max(0, production.quantity - ItemService.getAvailableCapacity(inventories));
    }

    private getTimeLeftSeconds(production: BuildingCurrentProduction): number {
        return Math.max(0, Math.ceil((Date.parse(production.end_time) - Date.now()) / 1000));
    }
}
