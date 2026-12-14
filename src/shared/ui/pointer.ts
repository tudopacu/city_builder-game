// Phaser listens for mouse presses on the whole window, so a click on a menu or toolbar
// button drawn over the game also reaches the building or tile underneath it. Game objects
// and the camera only react to presses that began on the game canvas.

/** The DOM elements a Phaser pointer was pressed and released on. */
export interface PointerElements {
    downElement: unknown;
    upElement: unknown;
}

/** Whether the press began on the game canvas, not on a menu or toolbar over it. */
export function pressedOnCanvas(pointer: Pick<PointerElements, 'downElement'>, canvas: HTMLCanvasElement): boolean {
    return pointer.downElement === canvas;
}

/** Whether the press began and ended on the game canvas. */
export function clickedOnCanvas(pointer: PointerElements, canvas: HTMLCanvasElement): boolean {
    return pointer.downElement === canvas && pointer.upElement === canvas;
}
