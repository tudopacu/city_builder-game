import { getJson } from '../../../net/http';
import { GetItemsResponse, GetPlayerInventoriesResponse, Item, PlayerInventory } from '../../../net/protocol';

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
}
