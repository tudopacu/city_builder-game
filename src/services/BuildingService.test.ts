import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../configuration';
import {
    emptyResponse,
    jsonResponse,
    silenceConsoleErrors,
    stubFetch,
    textResponse,
} from '../testing/fetchStub';
import { BuildingService } from './BuildingService';

const currentProduction = {
    id: 3,
    end_time: '2026-12-14T10:00:00Z',
    status: 'PENDING',
    building_production_id: 12,
    item_name: 'Bread',
    quantity: 2,
};

describe('BuildingService', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('getBuildings', () => {
        it('loads the building catalog', async () => {
            const buildings = [{ id: 1, name: 'Hut', width: 1, length: 1, building_category: 'Housing', costs: [], productions: [] }];
            const calls = stubFetch(jsonResponse({ buildings }));

            expect(await BuildingService.getBuildings()).toEqual(buildings);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/buildings`);
            expect(calls[0].init?.method).toBe('GET');
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('returns no buildings when the request fails', async () => {
            stubFetch(jsonResponse({ error: 'boom' }, 500));
            expect(await BuildingService.getBuildings()).toEqual([]);

            stubFetch(new TypeError('network down'));
            expect(await BuildingService.getBuildings()).toEqual([]);
        });
    });

    describe('getPlayerBuildings', () => {
        it('loads the player buildings of a map', async () => {
            const playerBuildings = [{ id: 5, building: { id: 1, name: 'Hut' }, level: 1, x: 2, y: 3, building_current_production: null }];
            const calls = stubFetch(jsonResponse({ player_buildings: playerBuildings }));

            expect(await BuildingService.getPlayerBuildings(4)).toEqual(playerBuildings);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/get_player_buildings/4`);
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('returns no player buildings when the request fails', async () => {
            stubFetch(jsonResponse({ error: {} }, 500));
            expect(await BuildingService.getPlayerBuildings(4)).toEqual([]);
        });
    });

    describe('addPlayerBuilding', () => {
        const request = { map_id: 7, building_id: 2, x: 4, y: 5 };
        const placed = {
            id: 42,
            building: { id: 2, name: 'Barn', description: '', width: 2, length: 2, building_category: 'Storage' },
            level: 1, x: 4, y: 5, building_current_production: null,
        };

        it('posts the placement and returns the building as the server stored it', async () => {
            const calls = stubFetch(jsonResponse({ player_building: placed }, 201));

            expect(await BuildingService.addPlayerBuilding(request)).toEqual({ playerBuilding: placed });
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/add_building`);
            expect(calls[0].init?.method).toBe('POST');
            expect(calls[0].init?.credentials).toBe('include');
            expect(calls[0].init?.headers).toEqual({ 'Content-Type': 'application/json' });
            expect(JSON.parse(String(calls[0].init?.body))).toEqual(request);
        });

        it('returns the server reason when the placement is refused', async () => {
            stubFetch(jsonResponse({ error: 'Not enough population' }, 400));
            expect(await BuildingService.addPlayerBuilding(request))
                .toEqual({ playerBuilding: null, error: 'Not enough population' });
        });

        it('returns no building for 204 No Content or a body without a usable building', async () => {
            stubFetch(emptyResponse(204));
            expect(await BuildingService.addPlayerBuilding(request)).toEqual({ playerBuilding: null });

            stubFetch(jsonResponse({ message: 'ok' }, 201));
            expect(await BuildingService.addPlayerBuilding(request)).toEqual({ playerBuilding: null });

            stubFetch(jsonResponse({ player_building: { ...placed, id: 0 } }, 201));
            expect(await BuildingService.addPlayerBuilding(request)).toEqual({ playerBuilding: null });

            stubFetch(jsonResponse({ player_building: { id: 42 } }, 201));
            expect(await BuildingService.addPlayerBuilding(request)).toEqual({ playerBuilding: null });
        });

        it('returns no building and no reason when the network fails', async () => {
            stubFetch(new TypeError('network down'));
            expect(await BuildingService.addPlayerBuilding(request)).toEqual({ playerBuilding: null });
        });
    });

    describe('removePlayerBuilding', () => {
        it('sends a DELETE for the player building', async () => {
            const calls = stubFetch(jsonResponse({ message: 'player building deleted successfully' }));

            expect(await BuildingService.removePlayerBuilding(5)).toEqual({ success: true });
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/remove_player_building/5`);
            expect(calls[0].init?.method).toBe('DELETE');
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('passes on the reason the backend gives for refusing', async () => {
            stubFetch(jsonResponse({ error: 'cannot remove housing: 4 population is in use but only 2 would remain' }, 409));

            expect(await BuildingService.removePlayerBuilding(5)).toEqual({
                success: false,
                error: 'cannot remove housing: 4 population is in use but only 2 would remain',
            });
        });

        it('reports a failure without a reason when the body is not JSON', async () => {
            stubFetch(textResponse('Bad Gateway', 502));
            expect(await BuildingService.removePlayerBuilding(5)).toEqual({ success: false, error: undefined });
        });

        it('reports a failure without a reason when the request does not reach the backend', async () => {
            stubFetch(new TypeError('network down'));
            expect(await BuildingService.removePlayerBuilding(5)).toEqual({ success: false });
        });
    });

    describe('startProduction', () => {
        it('POSTs the recipe and returns the new production', async () => {
            const calls = stubFetch(jsonResponse({
                building_current_production: currentProduction,
                current_timestamp: '2026-12-14T09:59:00Z',
            }, 201));

            expect(await BuildingService.startProduction(5, 12)).toEqual(currentProduction);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/start_production/5/12`);
            expect(calls[0].init?.method).toBe('POST');
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('returns null when the backend refuses or cannot be reached', async () => {
            stubFetch(jsonResponse({ error: 'production already in progress' }, 409));
            expect(await BuildingService.startProduction(5, 12)).toBeNull();

            stubFetch(new TypeError('network down'));
            expect(await BuildingService.startProduction(5, 12)).toBeNull();
        });
    });

    describe('collectProduction', () => {
        it('PUTs the collection and reports success', async () => {
            const calls = stubFetch(jsonResponse({ message: 'production collected successfully' }));

            expect(await BuildingService.collectProduction(5, 12)).toBe(true);
            expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/collect_production/5/12`);
            expect(calls[0].init?.method).toBe('PUT');
            expect(calls[0].init?.credentials).toBe('include');
        });

        it('reports failure when the backend refuses or cannot be reached', async () => {
            stubFetch(jsonResponse({ error: 'not enough capacity: available 1, requested 2' }, 400));
            expect(await BuildingService.collectProduction(5, 12)).toBe(false);

            stubFetch(new TypeError('network down'));
            expect(await BuildingService.collectProduction(5, 12)).toBe(false);
        });
    });
});
