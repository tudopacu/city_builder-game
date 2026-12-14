import { describe, expect, it } from 'vitest';
import { isReady, secondsLeft } from './production';

const endTime = '2026-12-14T10:00:00Z';
const end = Date.parse(endTime);

describe('production rules', () => {
    it('makes a pending job ready once its end time has passed, like CollectProduction', () => {
        const job = { status: 'PENDING' as const, end_time: endTime };
        expect(isReady(job, end - 1)).toBe(false);
        expect(isReady(job, end)).toBe(true);
        expect(isReady(job, end + 1)).toBe(true);
    });

    it('treats DONE as ready and COLLECTED as not ready, whatever the time', () => {
        expect(isReady({ status: 'DONE', end_time: endTime }, end - 60_000)).toBe(true);
        expect(isReady({ status: 'COLLECTED', end_time: endTime }, end + 60_000)).toBe(false);
    });

    it('never treats a job with an unreadable end time as ready', () => {
        expect(isReady({ status: 'PENDING', end_time: 'soon' }, end)).toBe(false);
        expect(secondsLeft({ status: 'PENDING', end_time: 'soon' }, end)).toBe(0);
    });

    it('counts whole seconds left, rounding up', () => {
        const job = { status: 'PENDING' as const, end_time: endTime };
        expect(secondsLeft(job, end - 90_000)).toBe(90);
        expect(secondsLeft(job, end - 1_500)).toBe(2);
        expect(secondsLeft(job, end)).toBe(0);
        expect(secondsLeft({ status: 'DONE', end_time: endTime }, end - 90_000)).toBe(0);
    });
});
