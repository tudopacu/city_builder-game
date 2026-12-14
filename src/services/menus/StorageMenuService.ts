import Phaser from 'phaser';
import { MenuView, detail } from './MenuView';
import { PlayerBuilding } from '../../models/PlayerBuilding';
import { PlayerInventory } from '../../models/PlayerInventory';
import { villageStore } from '../../application/villageStore';

export class StorageMenuService {

    constructor(
        private scene: Phaser.Scene,
        private view: MenuView,
    ) {
        this.scene.events.on('buildingStorageClicked', (playerBuildingId: number) => {
            this.showStorageMenu(playerBuildingId);
        });
    }

    private showStorageMenu(playerBuildingId: number): void {

        const playerBuildings: PlayerBuilding[] = this.scene.registry.get('playerBuildings') || [];
        const building = playerBuildings.find(candidate => candidate.id === playerBuildingId);
        if (!building) return;

        const inventories: PlayerInventory[] = this.scene.registry.get('playerInventories') || [];
        const items = villageStore(this.scene).get('items');
        const storedItems = inventories
            .filter(inventory => inventory.player_building_id === playerBuildingId)
            .flatMap(inventory => inventory.items || [])
            .filter(item => item.quantity > 0);

        const body = this.view.open(`${building.building.name} Storage`);
        if (!storedItems.length) detail(body, 'No items stored.');
        for (const item of storedItems) {
            const row = document.createElement('div');
            row.className = 'storage-row';
            detail(row, items.find(candidate => candidate.id === item.item_id)?.name ?? `Item ${item.item_id}`);
            detail(row, String(item.quantity));
            body.append(row);
        }
    }
}
