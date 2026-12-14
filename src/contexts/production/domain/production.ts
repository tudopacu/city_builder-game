// Production rules: when a production job is ready to collect.
// Pure: no Phaser, no DOM, no network.

/** The statuses the server uses (BuildingCurrentProduction.status). */
export type ProductionStatus = 'PENDING' | 'DONE' | 'COLLECTED';

/** A production job in a building, as the API names its fields. */
export interface ProductionJob {
    status: ProductionStatus;
    /** RFC 3339 time at which the job is ready. */
    end_time: string;
}

/**
 * Whether the job can be collected at `now` (milliseconds since the epoch).
 * Mirrors CollectProduction (city_builder-api/api/services/buildingProductionService.go):
 * a job that is not collected yet is ready once its end time has passed. The
 * server only marks a job DONE when the buildings are loaded again, so a PENDING
 * job can be ready too. A job without a readable end time is never ready here;
 * the server decides.
 */
export function isReady(job: ProductionJob, now: number): boolean {
    if (job.status === 'COLLECTED') return false;
    if (job.status === 'DONE') return true;
    return Date.parse(job.end_time) <= now;
}

/** Whole seconds until the job is ready: zero when it is ready or the end time is unreadable. */
export function secondsLeft(job: ProductionJob, now: number): number {
    if (isReady(job, now)) return 0;
    const left = Math.ceil((Date.parse(job.end_time) - now) / 1000);
    return Number.isFinite(left) ? Math.max(0, left) : 0;
}
