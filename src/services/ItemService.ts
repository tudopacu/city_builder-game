import { getJson } from '../net/http';
import { GetItemsResponse, GetPlayerInventoriesResponse } from '../net/protocol';
import { Item } from '../models/Item';
import { PlayerInventory } from '../models/PlayerInventory';

export class ItemService {
    static async getItems(): Promise<Item[]> {
        try {
            const data = await getJson<GetItemsResponse>('/game/items');
            return data.items || [];
        } catch (error) {
            console.error('Error fetching items:', error);
            return [];
        }
    }

    static async getPlayerInventories(mapId: number): Promise<PlayerInventory[]> {
        try {
            const data = await getJson<GetPlayerInventoriesResponse>(`/game/get_player_inventories/${mapId}`);
            return data.player_inventory?.player_inventories || [];
        } catch (error) {
            console.error('Error fetching player inventories:', error);
            return [];
        }
    }

    static getAvailableQuantity(itemId: number, inventories: PlayerInventory[]): number {
        let quantity = 0;
        for (const inventory of inventories) {
            for (const item of inventory.items || []) {
                if (item.item_id === itemId) {
                    quantity += item.quantity;
                }
            }
        }
        return quantity;
    }

    static getAvailableCapacity(inventories: PlayerInventory[]): number {
        let capacity = 0;
        let quantity = 0;
        for (const inventory of inventories) {
            capacity += inventory.capacity;
            for (const item of inventory.items || []) {
                quantity += item.quantity;
            }
        }
        return Math.max(0, capacity - quantity);
    }
}
