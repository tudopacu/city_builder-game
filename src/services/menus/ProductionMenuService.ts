import Phaser from 'phaser';
import { GameMap } from '../../models/GameMap';
import { PlayerInventory } from '../../models/PlayerInventory';
import { BuildingCurrentProduction, PlayerBuilding } from '../../models/PlayerBuilding';
import { BuildingProductionItem, BuildingWithDetails } from '../../net/protocol';
import { MenuView, menuButton, detail } from './MenuView';
import { BuildingService } from '../BuildingService';
import { ItemService } from '../ItemService';
import { missingCapacity } from '../../domain/storage';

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
        const currentProduction = playerBuilding?.building_current_production;
        if (currentProduction) {
            this.showCurrentProduction(currentProduction, playerBuildingId);
            return;
        }

        const buildingId = playerBuilding?.building?.id;
        const building = buildings.find(candidate => candidate.id === buildingId);
        const productions = building?.productions || [];

        const body = this.view.open('Building Production');
        if (!productions.length) detail(body, 'No productions available.');
        for (const production of productions) {
            const row = menuButton(`${production.item_name} × ${production.quantity}`, async () => {
                row.disabled = true;
                try {
                    const started = await this.startProduction(production, playerBuildingId);
                    if (started && body.isConnected) this.view.close();
                } finally {
                    row.disabled = false;
                }
            });
            row.classList.add('village-choice');
            detail(row, `Production time: ${production.production_time_seconds}s`, 'choice-detail');
            body.append(row);
        }
    }

    private showCurrentProduction(production: BuildingCurrentProduction, playerBuildingId: number): void {
        const body = this.view.open('Current Production', () => {
            this.productionTimer?.remove(false);
            this.productionTimer = null;
        });
        const done = production.status.toLowerCase() === 'done';
        const missingSpace = done ? this.getMissingStorageSpace(production) : 0;
        const insufficientSpace = missingSpace > 0;

        detail(body, `${production.item_name} × ${production.quantity}`);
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
            timer.textContent = `Time left: ${this.formatTime(timeLeft)}`;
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
        return missingCapacity(inventories, production.quantity);
    }

    private getTimeLeftSeconds(production: BuildingCurrentProduction): number {
        return Math.max(0, Math.ceil((Date.parse(production.end_time) - Date.now()) / 1000));
    }

    private formatTime(totalSeconds: number): string {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        return [hours, minutes, seconds].map(value => value.toString().padStart(2, '0')).join(':');
    }
}
