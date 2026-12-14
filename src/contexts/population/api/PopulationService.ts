import { getJson } from '../../../net/http';
import { GetPopulationResponse, Population } from '../../../net/protocol';

export class PopulationService {
    static async getPopulation(mapId: number): Promise<Population | null> {
        try {
            const data = await getJson<GetPopulationResponse>(`/game/get_player_population/${mapId}`);
            return data.population || null;
        } catch (error) {
            console.error('Error fetching population:', error);
            return null;
        }
    }
}
