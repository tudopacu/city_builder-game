import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../configuration';
import { Player } from '../models/Player';
import { jsonResponse, silenceConsoleErrors, stubFetch } from '../testing/fetchStub';
import { PlayerService } from './PlayerService';

describe('PlayerService', () => {
    beforeEach(silenceConsoleErrors);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('loads the signed-in player', async () => {
        const calls = stubFetch(jsonResponse({ player: { id: 3, username: 'ada' } }));

        expect(await PlayerService.getPlayer()).toEqual({ player: { id: 3, username: 'ada' } });
        expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/get_player`);
        expect(calls[0].init?.credentials).toBe('include');
    });

    it('returns undefined when the request fails', async () => {
        stubFetch(jsonResponse({ error: 'unauthenticated' }, 401));
        expect(await PlayerService.getPlayer()).toBeUndefined();

        stubFetch(new TypeError('network down'));
        expect(await PlayerService.getPlayer()).toBeUndefined();
    });

    it('Player.getPlayer fails when there is no signed-in player', async () => {
        stubFetch(jsonResponse({ player: { id: 3, username: 'ada' } }), jsonResponse({ error: 'Player not found' }, 404));

        expect(await Player.getPlayer()).toEqual({ id: 3, username: 'ada' });
        await expect(Player.getPlayer()).rejects.toThrow('Player not found');
    });
});
