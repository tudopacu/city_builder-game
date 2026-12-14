import { CONFIG } from '../configuration';

// The one place that talks HTTP to the game API. It sends the session cookie, encodes JSON
// bodies and turns refusals into ApiError. Callers decide what a failure means for them.

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** A response outside 2xx. `serverMessage` is the backend's `error` text, when it sent one. */
export class ApiError extends Error {
    constructor(
        readonly status: number,
        readonly serverMessage: string | undefined,
        method: HttpMethod,
        path: string,
    ) {
        super(serverMessage ?? `${method} ${path} failed with status ${status}`);
        this.name = 'ApiError';
    }
}

export interface RequestOptions {
    /** Sent as JSON. */
    body?: unknown;
    signal?: AbortSignal;
}

/**
 * Sends a request and returns the successful response with its body still unread.
 * Throws ApiError for statuses outside 2xx. Network errors and aborts pass through unchanged.
 */
export async function send(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<Response> {
    const init: RequestInit = { method, credentials: 'include' };
    if (options.signal) {
        init.signal = options.signal;
    }
    if (options.body !== undefined) {
        init.headers = { 'Content-Type': 'application/json' };
        init.body = JSON.stringify(options.body);
    }

    const response = await fetch(`${CONFIG.backendUrl}${path}`, init);
    if (!response.ok) {
        throw new ApiError(response.status, await readServerMessage(response), method, path);
    }
    return response;
}

/** GETs a path and returns its JSON body. */
export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
    const response = await send('GET', path, { signal });
    return await response.json() as T;
}

/**
 * GETs a path and turns API refusals into an Error with a message the player can read:
 * `signedOut` for 401, `failed` otherwise. Network errors and aborts pass through unchanged.
 */
export async function loadOrExplain<T>(path: string, signal: AbortSignal | undefined, failed: string, signedOut = failed): Promise<T> {
    try {
        return await getJson<T>(path, signal);
    } catch (error) {
        if (error instanceof ApiError) {
            throw new Error(error.status === 401 ? signedOut : failed);
        }
        throw error;
    }
}

async function readServerMessage(response: Response): Promise<string | undefined> {
    try {
        const body: unknown = await response.json();
        if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' && body.error) {
            return body.error;
        }
    } catch {
        // Not JSON, for example an HTML error page from a proxy.
    }
    return undefined;
}
