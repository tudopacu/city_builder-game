import Phaser from 'phaser';
import { MenuView, detail } from '../../../services/menus/MenuView';
import { villageStore } from '../../../application/villageStore';
import {villageEvents} from "../../../application/villageEvents";

export class StorageMenuService {

    constructor(
        private scene: Phaser.Scene,
        private view: MenuView,
    ) {
        villageEvents(this.scene).on('storageMenuRequested', (playerBuildingId: number) => {
            this.showStorageMenu(playerBuildingId);
        });
    }

    private showStorageMenu(playerBuildingId: number): void {

        const playerBuildings = villageStore(this.scene).get('playerBuildings');
        const building = playerBuildings.find(candidate => candidate.id === playerBuildingId);
        if (!building) return;

        const inventories = villageStore(this.scene).get('playerInventories');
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
