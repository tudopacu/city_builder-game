// Use cases for placing and removing buildings. They check what the client
// can know, ask the server, and on success store the server's answer and say
// what happened. The UI only shows the outcome.

import { describePlacementProblem, placementProblem } from '../domain/construction';
import { canSupport, populationCost } from '../../population/domain/population';
import { canAfford } from '../../storage/domain/storage';
import type { BuildingWithDetails, PlayerBuilding } from '../../../net/protocol';
import { BuildingService } from '../api/BuildingService';
import { ItemService } from '../../storage/api/ItemService';
import type { Footprint } from '../../../shared/footprint';
import { failed, Outcome, succeeded, VillageContext } from '../../../application/villageContext';

export const NOT_ENOUGH_POPULATION = 'Not enough population. Build housing first.';
export const NOT_ENOUGH_ITEMS = 'You do not have enough items for this building.';

/**
 * Places `building` on `footprint`. The checks here only save a request: the
 * server checks everything again and its answer decides.
 */
export async function placeBuilding(
    context: VillageContext,
    building: BuildingWithDetails,
    footprint: Footprint,
): Promise<Outcome<PlayerBuilding>> {
    const { store } = context;
    const map = store.get('map');
    if (!map) return failed('The village is not loaded yet.');

    const problem = placementProblem(footprint, map.terrains, store.get('playerBuildings'));
    if (problem) return failed(describePlacementProblem(problem));
    if (!canAfford(building.costs ?? [], store.get('playerInventories'))) return failed(NOT_ENOUGH_ITEMS);
    if (!canSupport(store.get('population'), populationCost(building))) return failed(NOT_ENOUGH_POPULATION);

    const result = await BuildingService.addPlayerBuilding({
        map_id: map.id,
        building_id: building.id,
        x: footprint.x,
        y: footprint.y,
    });
    const placed = result.playerBuilding;
    if (!placed) return failed(result.error || 'The building could not be placed.');

    // The server's copy has the real category, level and image, so storage
    // buildings open their storage menu straight away.
    store.update('playerBuildings', buildings => [...buildings, placed]);
    context.events.emit('buildingPlaced', placed);

    // Building spent items, and uses population or adds it when it is housing.
    store.set('playerInventories', await ItemService.getPlayerInventories(map.id));
    await context.refreshPopulation(map.id);
    return succeeded(placed);
}

export async function removeBuilding(context: VillageContext, playerBuildingId: number): Promise<Outcome> {
    const { success, error } = await BuildingService.removePlayerBuilding(playerBuildingId);
    // For example: housing cannot be removed while its population is in use.
    if (!success) return failed(error || 'Could not remove the building.');

    const { store } = context;
    store.update('playerBuildings', buildings => buildings.filter(building => building.id !== playerBuildingId));
    context.events.emit('buildingRemoved', playerBuildingId);

    // Removing a storage building deletes what it held, and removing any building
    // releases its population or the population it provided.
    const map = store.get('map');
    if (map) {
        store.set('playerInventories', await ItemService.getPlayerInventories(map.id));
        await context.refreshPopulation(map.id);
    }
    return succeeded(undefined);
}
