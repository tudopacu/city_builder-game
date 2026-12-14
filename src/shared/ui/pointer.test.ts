import { describe, expect, it } from 'vitest';
import { clickedOnCanvas, pressedOnCanvas } from './pointer';

// Tests run without a DOM: the checks only compare element references.
const canvas = { tagName: 'CANVAS' } as unknown as HTMLCanvasElement;
const button = { tagName: 'BUTTON' };

describe('pressedOnCanvas', () => {
    it('accepts a press that began on the canvas', () => {
        expect(pressedOnCanvas({ downElement: canvas }, canvas)).toBe(true);
    });

    it('ignores a press on a menu button over the game', () => {
        expect(pressedOnCanvas({ downElement: button }, canvas)).toBe(false);
    });
});

describe('clickedOnCanvas', () => {
    it('accepts a press and release on the canvas', () => {
        expect(clickedOnCanvas({ downElement: canvas, upElement: canvas }, canvas)).toBe(true);
    });

    it('ignores a click on a menu button over a building', () => {
        expect(clickedOnCanvas({ downElement: button, upElement: button }, canvas)).toBe(false);
    });

    it('ignores a press on the canvas released over a menu', () => {
        expect(clickedOnCanvas({ downElement: canvas, upElement: button }, canvas)).toBe(false);
    });
});
