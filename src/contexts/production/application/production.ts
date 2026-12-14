// Use cases for starting and collecting production in a building.

import { isReady } from '../domain/production';
import { missingCapacity } from '../../storage/domain/storage';
import type { BuildingCurrentProduction, BuildingProductionItem, PlayerBuilding } from '../../../net/protocol';
import { ProductionService } from '../api/ProductionService';
import { ItemService } from '../../storage/api/ItemService';
import { failed, Outcome, succeeded, VillageContext } from '../../../application/villageContext';

function withProduction(
    buildings: PlayerBuilding[],
    playerBuildingId: number,
    production: BuildingCurrentProduction | null,
): PlayerBuilding[] {
    return buildings.map(building =>
        building.id === playerBuildingId ? { ...building, building_current_production: production } : building,
    );
}

export async function startProduction(
    context: VillageContext,
    playerBuildingId: number,
    recipe: BuildingProductionItem,
): Promise<Outcome<BuildingCurrentProduction>> {
    const job = await ProductionService.startProduction(playerBuildingId, recipe.building_production_id);
    if (!job) return failed('The production could not be started.');

    context.store.update('playerBuildings', buildings => withProduction(buildings, playerBuildingId, job));
    context.events.emit('productionStarted', playerBuildingId);
    return succeeded(job);
}

export async function collectProduction(
    context: VillageContext,
    playerBuildingId: number,
    job: BuildingCurrentProduction,
): Promise<Outcome> {
    const { store } = context;
    if (!isReady(job, context.now())) return failed('This production is not ready yet.');
    const missing = missingCapacity(store.get('playerInventories'), job.quantity);
    if (missing > 0) {
        return failed(`Not enough space in the storage. Missing ${missing} ${missing === 1 ? 'unit' : 'units'} of space.`);
    }

    const collected = await ProductionService.collectProduction(playerBuildingId, job.building_production_id);
    if (!collected) return failed('The production could not be collected.');

    const map = store.get('map');
    if (map) {
        store.set('playerInventories', await ItemService.getPlayerInventories(map.id));
    }
    store.update('playerBuildings', buildings => withProduction(buildings, playerBuildingId, null));
    context.events.emit('productionCollected', playerBuildingId);
    return succeeded(undefined);
}
