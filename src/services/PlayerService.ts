import { getJson } from '../net/http';
import { PlayerByCookieResponse } from '../net/protocol';

export class PlayerService {
    static async getPlayer(): Promise<PlayerByCookieResponse | undefined> {
        try {
            return await getJson<PlayerByCookieResponse>('/game/get_player');
        } catch (error) {
            console.error('Error fetching player data:', error);
            return undefined;
        }
    }
}
