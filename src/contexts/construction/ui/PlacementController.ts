import Phaser from "phaser";
import {isoToTile, tileToIso} from "../../../render/isoProjection";
import Camera = Phaser.Cameras.Scene2D.Camera;
import {BuildingWithDetails} from "../../../net/protocol";
import {villageStore} from "../../../shared/villageStore";
import {Footprint, footprintWithFrontCorner} from "../../../shared/footprint";
import {describePlacementProblem, PlacementProblem, placementProblem} from "../domain/construction";
import {villageEvents} from "../../../shared/villageEvents";
import type {VillageContext} from "../../../shared/villageContext";
import {placeBuilding} from "../application/construction";
import {pressedOnCanvas} from "../../../shared/ui/pointer";

// Building overlay constants
const OVERLAY_OFFSET_Y = 16;
const OVERLAY_WIDTH = 48;
const OVERLAY_HEIGHT = 24;
const OVERLAY_ALPHA = 0.4;
const PREVIEW_ALPHA = 0.7;

/**
 * Placement mode: shows the chosen building under the cursor, green where it
 * may stand and red where it may not, and places it on a left click.
 * Right click or ESC cancels. The rules and the request are in placeBuilding.
 */
export class PlacementController {

    private buildingPreview: Phaser.GameObjects.Image | null = null;
    private buildingOverlay: Phaser.GameObjects.Rectangle | null = null;
    // Why the building cannot go where the preview is, or null when it can.
    private placementIssue: PlacementProblem | null = null;
    // Where the building would go: the cursor marks the front tile of the footprint.
    private previewFootprint: Footprint | null = null;
    // The building being placed, while placement mode is on.
    private currentBuilding: BuildingWithDetails | null = null;
    // True while the server is asked to place it, so a second click does not place it twice.
    private placementPending = false;

    constructor(
        private scene: Phaser.Scene,
        // The world layer: the preview is drawn there, above the buildings.
        private layer: Phaser.GameObjects.Layer,
        private worldCamera: Camera,
        private context: VillageContext,
    ) {
        this.scene.input.keyboard?.on('keydown-ESC', () => {
            if (this.active) {
                this.exitPlacementMode();
            }
        });

        this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.active && pressedOnCanvas(pointer, this.scene.game.canvas)) {
                this.handlePointerDown(pointer);
            }
        });

        this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            if (this.active) {
                this.updateBuildingPreview(pointer);
            }
        });

        villageEvents(this.scene).on('placementRequested', (building: BuildingWithDetails) => {
            // Choosing another building while placing one starts over with its preview.
            this.exitPlacementMode();
            this.currentBuilding = building;
        });
    }

    /** True while a building is being placed. The camera does not drag then. */
    public get active(): boolean {
        return this.currentBuilding !== null;
    }

    private handlePointerDown(pointer: Phaser.Input.Pointer): void {
        if (pointer.leftButtonDown()) {
            // Only start counting clicks after preview is created (on first mouse move)
            if (!this.buildingPreview) {
                return;
            }
            void this.placeBuildingAtMouse(this.scene.input);
        } else if (pointer.rightButtonDown()) {
            // Right-click cancels building placement
            this.exitPlacementMode();
        }
    }

    private exitPlacementMode(): void {
        this.currentBuilding = null;
        this.previewFootprint = null;
        this.placementIssue = null;

        // Clean up preview and overlay
        if (this.buildingPreview) {
            this.buildingPreview.destroy();
            this.buildingPreview = null;
        }

        if (this.buildingOverlay) {
            this.buildingOverlay.destroy();
            this.buildingOverlay = null;
        }
    }

    private updateBuildingPreview(pointer: Phaser.Input.Pointer): void {
        const building = this.currentBuilding;
        if (!building) {
            return;
        }

        // Convert screen coordinates to world coordinates
        const worldPoint = this.worldCamera.getWorldPoint(pointer.x, pointer.y);

        // Convert world coordinates to tile coordinates
        const tilePos = isoToTile(worldPoint.x, worldPoint.y);

        // Snap to isometric grid
        const isoCoords = tileToIso(tilePos.x, tilePos.y);

        // Create or update building preview
        if (!this.buildingPreview) {
            this.buildingPreview = this.scene.add.image(isoCoords.isoX, isoCoords.isoY, 'building_' + building.id);
            this.buildingPreview.setOrigin(0.5, 1);
            this.buildingPreview.setAlpha(PREVIEW_ALPHA);
            this.buildingPreview.setDepth(10000); // High depth to always be on top
            this.layer.add(this.buildingPreview);
        } else {
            this.buildingPreview.setPosition(isoCoords.isoX, isoCoords.isoY);
        }

        // The sprite stands on the cursor tile and covers the tiles behind it,
        // so that is the footprint to check and to send.
        this.previewFootprint = footprintWithFrontCorner(
            tilePos,
            building.width,
            building.length
        );

        // Only the player's own buildings are loaded, so the server may still refuse.
        const store = villageStore(this.scene);
        this.placementIssue = placementProblem(
            this.previewFootprint,
            store.get("map")?.terrains ?? [],
            store.get("playerBuildings"),
        );
        const overlayColor = this.placementIssue === null ? 0x00ff00 : 0xff0000;

        // Create or update overlay
        if (!this.buildingOverlay) {
            this.buildingOverlay = this.scene.add.rectangle(
                isoCoords.isoX,
                isoCoords.isoY - OVERLAY_OFFSET_Y,
                OVERLAY_WIDTH,
                OVERLAY_HEIGHT,
                overlayColor,
                OVERLAY_ALPHA
            );
            this.buildingOverlay.setOrigin(0.5, 0.5);
            this.buildingOverlay.setDepth(9999); // Just below building preview
            this.layer.add(this.buildingOverlay);
        } else {
            this.buildingOverlay.setPosition(isoCoords.isoX, isoCoords.isoY - OVERLAY_OFFSET_Y);
            this.buildingOverlay.setFillStyle(overlayColor, OVERLAY_ALPHA);
        }
    }

    private async placeBuildingAtMouse(input: Phaser.Input.InputPlugin): Promise<void> {
        // Update the preview one more time to ensure we have the latest state
        this.updateBuildingPreview(input.activePointer);

        const building = this.currentBuilding;
        const footprint = this.previewFootprint;
        if (!this.buildingPreview || !building || !footprint || this.placementPending) {
            return;
        }
        if (this.placementIssue) {
            villageEvents(this.scene).emit('messageRequested', describePlacementProblem(this.placementIssue));
            return;
        }

        this.placementPending = true;
        try {
            const outcome = await placeBuilding(this.context, building, footprint);
            if (!outcome.ok) {
                // Stay in placement mode so the player can try another tile.
                villageEvents(this.scene).emit('messageRequested', outcome.message);
                return;
            }
            // Unless placement was cancelled, or another building chosen, meanwhile.
            if (this.currentBuilding === building) {
                this.exitPlacementMode();
            }
        } finally {
            this.placementPending = false;
        }
    }
}
