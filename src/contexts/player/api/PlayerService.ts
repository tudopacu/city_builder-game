import { getJson } from '../../../net/http';
import { Player, PlayerByCookieResponse } from '../../../net/protocol';

export class PlayerService {
    static async getPlayer(): Promise<PlayerByCookieResponse | undefined> {
        try {
            return await getJson<PlayerByCookieResponse>('/game/get_player');
        } catch (error) {
            console.error('Error fetching player data:', error);
            return undefined;
        }
    }

    /** The signed-in player. Fails when nobody is signed in or the request fails. */
    static async getCurrentPlayer(): Promise<Player> {
        const response = await PlayerService.getPlayer();
        if (!response?.player) {
            throw new Error("Player not found");
        }
        return response.player;
    }
}
