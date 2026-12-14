import Phaser from "phaser";
import {isoToTile, tileToIso} from "../render/isoProjection";
import {GameMap} from "../models/GameMap";
import {WorldLayer} from "../layers/WorldLayer";
import Camera = Phaser.Cameras.Scene2D.Camera;
import {BuildingWithDetails} from "../net/protocol";
import {villageStore} from "../application/villageStore";
import {Footprint, footprintWithFrontCorner} from "../shared/footprint";
import {describePlacementProblem, isStorage, PlacementProblem, placementProblem} from "../domain/construction";
import {villageEvents} from "../application/villageEvents";
import {villageContext} from "../application/villageContext";
import {placeBuilding, removeBuilding} from "../application/construction";

// SVG data URL for a red X cursor (32x32, hotspot at center 16,16)
const REMOVE_CURSOR =
    `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E` +
    `%3Cline x1='4' y1='4' x2='28' y2='28' stroke='%23ff0000' stroke-width='3' stroke-linecap='round'/%3E` +
    `%3Cline x1='28' y1='4' x2='4' y2='28' stroke='%23ff0000' stroke-width='3' stroke-linecap='round'/%3E` +
    `%3C/svg%3E") 16 16, crosshair`;

export class PlayerBuildingsService {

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
    public buildingPlacementMode = false;
    public buildingRemoveMode = false;

    // Building overlay constants
    private OVERLAY_OFFSET_Y = 16;
    private OVERLAY_WIDTH = 48;
    private OVERLAY_HEIGHT = 24;
    private OVERLAY_ALPHA = 0.4;
    private PREVIEW_ALPHA = 0.7;

    private get map(): GameMap | null {
        return villageStore(this.scene).get("map");
    }

    constructor(
        private scene: Phaser.Scene,
        private worldLayer: WorldLayer,
        private worldCamera: Camera
    ) {
        this.scene.input.keyboard?.on('keydown-ESC', () => {
            if (this.buildingPlacementMode) {
                this.exitBuildingPlacementMode();
            }
            if (this.buildingRemoveMode) {
                this.exitBuildingRemoveMode();
            }
        });

        this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.buildingPlacementMode) {
                this.placeBuilding(pointer, this.scene.input);
            }
        });

        this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            if (this.buildingPlacementMode) {
                this.updateBuildingPreview(pointer);
                return;
            }
        });

        villageEvents(this.scene).on('placementRequested', (building: BuildingWithDetails) => {
            this.startBuildingPlacement(building);
        });

        villageEvents(this.scene).on('removeModeRequested', () => {
            this.enterBuildingRemoveMode();
        });

        villageEvents(this.scene).on('buildingClicked', (playerBuildingId: number) => {
            if (this.buildingRemoveMode && Number.isInteger(playerBuildingId) && playerBuildingId > 0) {
                void this.removeBuilding(playerBuildingId);
            } else if (!this.buildingRemoveMode && Number.isInteger(playerBuildingId) && playerBuildingId > 0) {
                const playerBuildings = villageStore(this.scene).get('playerBuildings');
                const clickedBuilding = playerBuildings.find(building => building.id === playerBuildingId);
                if (clickedBuilding && isStorage(clickedBuilding.building)) {
                    villageEvents(this.scene).emit('storageMenuRequested', playerBuildingId);
                } else {
                    villageEvents(this.scene).emit('productionMenuRequested', playerBuildingId);
                }
            }
        });
    }

    private placeBuilding(pointer: Phaser.Input.Pointer, input: Phaser.Input.InputPlugin): void {
        if (pointer.leftButtonDown()) {
            // Only start counting clicks after preview is created (on first mouse move)
            if (!this.buildingPreview) {
                return;
            }
            void this.placeBuildingAtMouse(input);
        } else if (pointer.rightButtonDown()) {
            // Right-click cancels building placement
            this.exitBuildingPlacementMode();
        }
    }

    private exitBuildingPlacementMode(): void {
        this.buildingPlacementMode = false;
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

    private enterBuildingRemoveMode(): void {
        this.buildingRemoveMode = true;
        this.scene.input.setDefaultCursor(REMOVE_CURSOR);
    }

    private exitBuildingRemoveMode(): void {
        this.buildingRemoveMode = false;
        this.scene.input.setDefaultCursor('default');
    }

    private async removeBuilding(playerBuildingId: number): Promise<void> {
        const outcome = await removeBuilding(villageContext(this.scene), playerBuildingId);
        if (!outcome.ok) {
            // For example: housing cannot be removed while its population is in use.
            villageEvents(this.scene).emit('messageRequested', outcome.message);
        }
        this.exitBuildingRemoveMode();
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
            this.buildingPreview.setAlpha(this.PREVIEW_ALPHA);
            this.buildingPreview.setDepth(10000); // High depth to always be on top
            this.worldLayer.getLayer().add(this.buildingPreview);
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
        const playerBuildings = villageStore(this.scene).get("playerBuildings");
        this.placementIssue = placementProblem(this.previewFootprint, this.map?.terrains ?? [], playerBuildings);
        const isValidPlacement = this.placementIssue === null;

        // Create or update overlay
        if (!this.buildingOverlay) {
            const overlayColor = isValidPlacement ? 0x00ff00 : 0xff0000;
            this.buildingOverlay = this.scene.add.rectangle(
                isoCoords.isoX,
                isoCoords.isoY - this.OVERLAY_OFFSET_Y,
                this.OVERLAY_WIDTH,
                this.OVERLAY_HEIGHT,
                overlayColor,
                this.OVERLAY_ALPHA
            );
            this.buildingOverlay.setOrigin(0.5, 0.5);
            this.buildingOverlay.setDepth(9999); // Just below building preview
            this.worldLayer.getLayer().add(this.buildingOverlay);
        } else {
            const overlayColor = isValidPlacement ? 0x00ff00 : 0xff0000;
            this.buildingOverlay.setPosition(isoCoords.isoX, isoCoords.isoY - this.OVERLAY_OFFSET_Y);
            this.buildingOverlay.setFillStyle(overlayColor, this.OVERLAY_ALPHA);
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
            const outcome = await placeBuilding(villageContext(this.scene), building, footprint);
            if (outcome.ok) {
                this.exitBuildingPlacementMode();
            } else {
                // Stay in placement mode so the player can try another tile.
                villageEvents(this.scene).emit('messageRequested', outcome.message);
            }
        } finally {
            this.placementPending = false;
        }
    }

    private startBuildingPlacement(building: BuildingWithDetails): void {
        this.buildingPlacementMode = true;
        this.currentBuilding = building;
    }
}
