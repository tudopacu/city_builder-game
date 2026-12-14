import { getJson } from '../net/http';
import { GetRoadsResponse } from '../net/protocol';
import { Road } from '../models/Road';

export class RoadService {
    static async getRoads(mapId: number): Promise<Road[]> {
        try {
            const data = await getJson<GetRoadsResponse>(`/game/roads/${mapId}`);
            return data.roads || [];
        } catch (error) {
            console.error('Error fetching roads:', error);
            return [];
        }
    }
}
