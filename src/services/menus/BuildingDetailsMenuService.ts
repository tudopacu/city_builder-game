import type Phaser from 'phaser';
import type { Item, PlayerBuilding, PlayerInventory } from '../../net/protocol';
import { addUpgradeAction, showUpgradeProgress } from '../BuildingUpgradeService';
import { getResearch } from '../ResearchService';
import { MenuView, detail, itemDetail } from './MenuView';

export class BuildingDetailsMenuService {
    constructor(private scene: Phaser.Scene, private view: MenuView) {
        this.scene.events.on('buildingDetailsClicked', (id: number) => this.open(id));
    }

    private open(id: number): void {
        const buildings: PlayerBuilding[] = this.scene.registry.get('playerBuildings') || [];
        const owned = buildings.find(b => b.id === id);
        if (!owned) return;

        const reopen = () => this.open(id);
        if (owned.upgrade) {
            showUpgradeProgress(this.scene, this.view, owned, reopen);
            return;
        }
        const body = this.view.open(owned.building.name);
        detail(body, `${owned.building.building_category} · Level ${owned.level}`);
        if (owned.building.building_category.toLowerCase().includes('storage')) {
            this.showInventory(body, id);
        }

        void getResearch().then(tree => {
            if (body.isConnected) addUpgradeAction(this.scene, body, owned, tree, reopen);
        }).catch(() => {
            if (body.isConnected) detail(body, 'Upgrade availability could not be loaded.', 'shortage');
        });
    }

    private showInventory(body: HTMLElement, id: number): void {
        const inventories: PlayerInventory[] = this.scene.registry.get('playerInventories') || [];
        const stores = inventories.filter(i => i.player_building_id === id);
        if (!stores.length) {
            detail(body, 'Storage information is unavailable.', 'shortage');
            return;
        }
        const items: Item[] = this.scene.registry.get('items') || [];
        const stacks = stores.flatMap(i => i.items || []).filter(item => item.quantity > 0);
        const used = stacks.reduce((sum, item) => sum + item.quantity, 0);
        const capacity = stores.reduce((sum, i) => sum + i.capacity, 0);
        detail(body, `${used} of ${capacity} items stored`);
        for (const stack of stacks) {
            const row = document.createElement('div');
            row.className = 'storage-row';
            const item = items.find(item => item.id === stack.item_id);
            itemDetail(row, item, item?.name ?? `Item ${stack.item_id}`);
            detail(row, String(stack.quantity));
            body.append(row);
        }
    }
}
