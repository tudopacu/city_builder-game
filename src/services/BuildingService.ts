import { ApiError, getJson, send } from '../net/http';
import {
    AddBuildingRequest,
    AddPlayerBuildingResponse,
    BuildingWithDetails,
    GetBuildingsResponse,
    GetPlayerBuildingsResponse,
    StartProductionResponse,
} from '../net/protocol';
import { BuildingCurrentProduction, PlayerBuilding } from '../models/PlayerBuilding';

export interface AddBuildingResult {
    /** The new player building, or null when nothing was placed. */
    playerBuildingId: number | null;
    /** The backend's reason for refusing, for example not enough population. */
    error?: string;
}

export class BuildingService {
    static async getBuildings(): Promise<BuildingWithDetails[]> {
        try {
            const data = await getJson<GetBuildingsResponse>('/game/buildings');
            return data.buildings || [];
        } catch (error) {
            console.error('Error fetching buildings:', error);
            return [];
        }
    }

    // Player-scoped requests never send a player ID: the backend acts on the
    // logged-in player from the auth cookie.
    static async getPlayerBuildings(mapId: number): Promise<PlayerBuilding[]> {
        try {
            const data = await getJson<GetPlayerBuildingsResponse>(`/game/get_player_buildings/${mapId}`);
            return data.player_buildings || [];
        } catch (error) {
            console.error('Error fetching player buildings:', error);
            return [];
        }
    }

    static async addPlayerBuilding(request: AddBuildingRequest): Promise<AddBuildingResult> {
        try {
            const response = await send('POST', '/game/add_building', { body: request });

            if (response.status === 204) {
                console.error('Add building response must include player_building.id, but received 204 No Content.');
                return { playerBuildingId: null };
            }

            const data = await response.json().catch(() => null) as AddPlayerBuildingResponse | null;
            const createdId = data?.player_building?.id;
            if (typeof createdId === 'number' && Number.isInteger(createdId) && createdId > 0) {
                return { playerBuildingId: createdId };
            }

            console.error('Building was created but no backend player building ID was returned.');
            return { playerBuildingId: null };
        } catch (error) {
            if (error instanceof ApiError) {
                return { playerBuildingId: null, error: error.serverMessage };
            }
            console.error('Error sending building to backend:', error);
            return { playerBuildingId: null };
        }
    }

    // Returns the backend's reason when removal is refused, for example when
    // removing housing would leave more population in use than housing provides.
    static async removePlayerBuilding(playerBuildingId: number): Promise<{ success: boolean; error?: string }> {
        try {
            await send('DELETE', `/game/remove_player_building/${playerBuildingId}`);
            return { success: true };
        } catch (error) {
            if (error instanceof ApiError) {
                return { success: false, error: error.serverMessage };
            }
            console.error('Error removing player building:', error);
            return { success: false };
        }
    }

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
