import { ApiError, send } from '../../../net/http';
import { BuildingCurrentProduction, StartProductionResponse } from '../../../net/protocol';

export class ProductionService {
    static async startProduction(
        playerBuildingId: number,
        buildingProductionId: number,
    ): Promise<BuildingCurrentProduction | null> {
        try {
            const response = await send('POST', `/game/start_production/${playerBuildingId}/${buildingProductionId}`);
            const data = await response.json() as StartProductionResponse;
            return data.building_current_production || null;
        } catch (error) {
            if (!(error instanceof ApiError)) {
                console.error('Error starting production:', error);
            }
            return null;
        }
    }

    static async collectProduction(
        playerBuildingId: number,
        buildingProductionId: number,
    ): Promise<boolean> {
        try {
            await send('PUT', `/game/collect_production/${playerBuildingId}/${buildingProductionId}`);
            return true;
        } catch (error) {
            if (!(error instanceof ApiError)) {
                console.error('Error collecting production:', error);
            }
            return false;
        }
    }
}
