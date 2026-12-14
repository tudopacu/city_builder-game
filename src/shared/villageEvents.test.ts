import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import { Emitter, villageEvents, VillageEventBus } from './villageEvents';

// Node's emitter behaves like Phaser's (both follow the same API) but is typed differently.
function emitter(): EventEmitter & Emitter {
    return new EventEmitter() as EventEmitter & Emitter;
}

describe('VillageEventBus', () => {
    it('delivers events with their arguments under the same names on the emitter', () => {
        const events = emitter();
        const bus = new VillageEventBus(events);
        const received: number[] = [];
        const raw: unknown[] = [];

        bus.on('buildingClicked', id => received.push(id));
        events.on('buildingClicked', (...args: unknown[]) => raw.push(args));
        bus.emit('buildingClicked', 7);

        expect(received).toEqual([7]);
        expect(raw).toEqual([[7]]);
    });

    it('stops listening when the returned function is called, or through off', () => {
        const bus = new VillageEventBus(emitter());
        const messages: string[] = [];
        const stop = bus.on('messageRequested', message => messages.push(message));
        const record = (message: string) => messages.push(`again: ${message}`);
        bus.on('messageRequested', record);

        bus.emit('messageRequested', 'one');
        stop();
        bus.off('messageRequested', record);
        bus.emit('messageRequested', 'two');

        expect(messages).toEqual(['one', 'again: one']);
    });

    it('listens once with once', () => {
        const bus = new VillageEventBus(emitter());
        let calls = 0;
        bus.once('buildMenuRequested', () => calls++);
        bus.emit('buildMenuRequested');
        bus.emit('buildMenuRequested');
        expect(calls).toBe(1);
    });

    it('returns one bus per emitter', () => {
        const scene = { events: emitter() };
        expect(villageEvents(scene)).toBe(villageEvents(scene));
    });
});
