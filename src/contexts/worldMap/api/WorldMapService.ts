import { ApiError, getJson, loadOrExplain } from '../../../net/http';
import {
    AtlasMarker,
    ContinentAccess,
    GetAtlasMarkersResponse,
    GetContinentAccessResponse,
} from '../../../net/protocol';

// The World Map's calls to the API. The server calls the village markers
// "atlas markers" (GET /maps/atlas); those wire names stay as the server has them.
export class WorldMapService {

    static async getContinentAccess(signal: AbortSignal): Promise<Map<string, ContinentAccess>> {
        let data: GetContinentAccessResponse;
        try {
            data = await getJson<GetContinentAccessResponse>('/maps/continents', signal);
        } catch (error) {
            if (!(error instanceof ApiError)) throw error;
            // The world overview is also visible before signing in.
            if (error.status === 401) return new Map();
            throw new Error('Continent unlocks could not be loaded.');
        }
        return new Map(data.continents.map(rule => [rule.continent, rule]));
    }

    static async getVillageMarkers(signal: AbortSignal): Promise<AtlasMarker[]> {
        const data = await loadOrExplain<GetAtlasMarkersResponse>('/maps/atlas', signal,
            'Villages could not be loaded.', 'Sign in through the player portal to see the villages.');
        return data.maps;
    }
}
