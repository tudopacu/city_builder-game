import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../configuration';
import { jsonResponse, stubFetch, textResponse } from '../testing/fetchStub';
import { ApiError, getJson, send } from './http';

describe('http', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('GETs JSON from the game API with the session cookie and no request body', async () => {
        const calls = stubFetch(jsonResponse({ items: [] }));

        expect(await getJson('/game/items')).toEqual({ items: [] });
        expect(calls[0].url).toBe(`${CONFIG.backendUrl}/game/items`);
        expect(calls[0].init).toEqual({ method: 'GET', credentials: 'include' });
    });

    it('passes the abort signal on', async () => {
        const signal = new AbortController().signal;
        const calls = stubFetch(jsonResponse({}));

        await getJson('/maps/atlas', signal);
        expect(calls[0].init?.signal).toBe(signal);
    });

    it('sends a body as JSON', async () => {
        const calls = stubFetch(jsonResponse({}, 201));

        const response = await send('POST', '/game/add_building', { body: { building_id: 1, map_id: 2, x: 3, y: 4 } });

        expect(response.status).toBe(201);
        expect(calls[0].init).toEqual({
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: '{"building_id":1,"map_id":2,"x":3,"y":4}',
        });
    });

    it('turns a refusal into an ApiError carrying the backend reason', async () => {
        stubFetch(jsonResponse({ error: 'not enough population: required 2, available 1' }, 400));

        const error = await send('POST', '/game/add_building').catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({
            status: 400,
            serverMessage: 'not enough population: required 2, available 1',
            message: 'not enough population: required 2, available 1',
        });
    });

    it.each([
        ['a non-JSON body', textResponse('<html>Bad Gateway</html>', 502)],
        ['an error that is not text', jsonResponse({ error: {} }, 500)],
        ['an empty error', jsonResponse({ error: '' }, 400)],
    ])('reports a refusal with %s without a server message', async (_case, response) => {
        stubFetch(response);

        const error = await send('DELETE', '/game/remove_player_building/5').catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).serverMessage).toBeUndefined();
        expect((error as ApiError).message).toBe(`DELETE /game/remove_player_building/5 failed with status ${response.status}`);
    });

    it('lets network errors through unchanged', async () => {
        const failure = new TypeError('network down');
        stubFetch(failure);

        await expect(getJson('/game/items')).rejects.toBe(failure);
    });
});
