import { loadOrExplain } from '../../../net/http';
import { GameMap, GetFirstMapResponse, GetMapResponse, MapSummary } from '../../../net/protocol';

// The village map calls to the API.
export class MapService {
    static async getFirstMap(signal?: AbortSignal): Promise<MapSummary | null> {
        const data = await loadOrExplain<GetFirstMapResponse>('/maps/first', signal,
            'The village could not be loaded.', 'Sign in through the player portal to see the village.');
        return data.map;
    }

    static async getMap(id: number, signal?: AbortSignal): Promise<GameMap> {
        const { map } = await loadOrExplain<GetMapResponse>(`/game/map/${id}`, signal, 'The village map could not be opened.');
        return map;
    }
}
