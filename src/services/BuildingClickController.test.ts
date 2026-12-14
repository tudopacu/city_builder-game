import { EventEmitter } from 'node:events';
import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { removeBuilding } from '../application/construction';
import { failed, succeeded } from '../application/villageContext';
import { BuildingClickController } from './BuildingClickController';

// The removal itself is tested with the use case; here only what the click does.
vi.mock('../application/construction', () => ({ removeBuilding: vi.fn() }));

const storage = { id: 3, building: { id: 2, name: 'Barn', building_category: 'Storage' } };
const farm = { id: 4, building: { id: 5, name: 'Farm', building_category: 'Production' } };

// The parts of a Phaser scene that a BuildingClickController uses.
function fakeScene() {
    const events = new EventEmitter();
    const emitted: unknown[][] = [];
    const keys = new EventEmitter();
    const cursors: string[] = [];
    const values = new Map<string, unknown>([['playerBuildings', [storage, farm]]]);
    const scene = {
        registry: { get: (key: string) => values.get(key), set: (key: string, value: unknown) => values.set(key, value) },
        events,
        input: { keyboard: keys, setDefaultCursor: (cursor: string) => cursors.push(cursor) },
    };
    const controller = new BuildingClickController(scene as unknown as Phaser.Scene);
    for (const name of ['storageMenuRequested', 'productionMenuRequested', 'messageRequested']) {
        events.on(name, (...args: unknown[]) => emitted.push([name, ...args]));
    }
    const click = (id: number) => events.emit('buildingClicked', id);
    return { controller, events, emitted, keys, cursors, click };
}

describe('BuildingClickController', () => {
    afterEach(() => {
        vi.mocked(removeBuilding).mockReset();
    });

    it('opens the storage menu for a storage building and the production menu otherwise', () => {
        const { emitted, click } = fakeScene();
        click(3);
        click(4);
        expect(emitted).toEqual([['storageMenuRequested', 3], ['productionMenuRequested', 4]]);
    });

    it('ignores ids that are not building ids', () => {
        const { emitted, click } = fakeScene();
        click(0);
        click(Number.NaN);
        expect(emitted).toEqual([]);
        expect(removeBuilding).not.toHaveBeenCalled();
    });

    it('removes the clicked building in remove mode, then leaves remove mode', async () => {
        vi.mocked(removeBuilding).mockResolvedValue(succeeded(undefined));
        const { controller, events, emitted, cursors, click } = fakeScene();

        events.emit('removeModeRequested');
        expect(controller.removeModeActive).toBe(true);
        click(4);
        await vi.waitFor(() => expect(controller.removeModeActive).toBe(false));

        expect(vi.mocked(removeBuilding).mock.calls[0][1]).toBe(4);
        expect(cursors.at(-1)).toBe('default');
        expect(emitted).toEqual([]);
    });

    it('shows why a building could not be removed', async () => {
        vi.mocked(removeBuilding).mockResolvedValue(failed('population in use'));
        const { controller, events, emitted, click } = fakeScene();

        events.emit('removeModeRequested');
        click(4);
        await vi.waitFor(() => expect(controller.removeModeActive).toBe(false));
        expect(emitted).toEqual([['messageRequested', 'population in use']]);
    });

    it('leaves remove mode on ESC without removing anything', () => {
        const { controller, events, keys, cursors } = fakeScene();
        events.emit('removeModeRequested');
        keys.emit('keydown-ESC');
        expect(controller.removeModeActive).toBe(false);
        expect(cursors.at(-1)).toBe('default');
        expect(removeBuilding).not.toHaveBeenCalled();
    });
});
