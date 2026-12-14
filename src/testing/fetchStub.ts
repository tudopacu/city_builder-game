import { vi } from 'vitest';

// Test helpers for code that calls the global fetch. Not part of the game bundle.

export interface RecordedRequest {
    url: string;
    init: RequestInit | undefined;
}

export function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

export function textResponse(body: string, status: number): Response {
    return new Response(body, { status });
}

export function emptyResponse(status: number): Response {
    return new Response(null, { status });
}

// Replaces fetch with a stub that answers with the given responses in order.
// An Error in the list makes that call reject, like a network failure.
export function stubFetch(...responses: Array<Response | Error>): RecordedRequest[] {
    const calls: RecordedRequest[] = [];
    const queue = [...responses];
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL, init?: RequestInit) => {
        calls.push({ url: String(url), init });
        const next = queue.shift();
        if (!next) throw new Error(`Unexpected fetch: ${String(url)}`);
        if (next instanceof Error) throw next;
        return next;
    }));
    return calls;
}

export function silenceConsoleErrors(): void {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
}
