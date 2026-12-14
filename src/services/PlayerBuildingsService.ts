import Phaser from "phaser";
import {isoToTile, tileToIso} from "../render/isoProjection";
import {GameMap} from "../models/GameMap";
import {WorldLayer} from "../layers/WorldLayer";
import Camera = Phaser.Cameras.Scene2D.Camera;
import {BuildingCost, BuildingWithDetails} from "../net/protocol";
import {PlayerBuilding} from "../models/PlayerBuilding";
import {BuildingService} from "./BuildingService";
import {ItemService} from "./ItemService";
import {PopulationService} from "./PopulationService";
import {villageStore} from "../application/villageStore";
import {Footprint, footprintWithFrontCorner} from "../shared/footprint";
import {canAfford} from "../domain/storage";
import {canSupport, populationCost} from "../domain/population";
import {describePlacementProblem, isStorage, PlacementProblem, placementProblem} from "../domain/construction";
import {villageEvents} from "../application/villageEvents";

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
    private currentBuildingId = 1;
    private currentBuildingName = '';
    private currentBuildingWidth = 1;
    private currentBuildingHeight = 1;
    private currentBuildingCosts: BuildingCost[] = [];
    private currentBuildingPopulationCost = 0;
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
        // Transactional: call backend first; only update local state on success
        const { success, error } = await BuildingService.removePlayerBuilding(playerBuildingId);

        if (success) {
            // Remove from the layer
            this.worldLayer.buildingRenderer?.removeBuildingObjects(playerBuildingId);

            // Remove from the playerBuildings registry
            const playerBuildings = villageStore(this.scene).get("playerBuildings");
            // Tile clicks look buildings up in this list, so its tiles are free again.
            const updated = playerBuildings.filter(b => b.id !== playerBuildingId);
            villageStore(this.scene).set("playerBuildings", updated);

            // Removing a building releases its population, or removes the population
            // a housing building provided.
            const mapId = this.map?.id;
            if (mapId) {
                await PopulationService.refresh(this.scene, mapId);
            }
        } else {
            console.error(`Failed to remove building ${playerBuildingId} from backend.`);
            // For example: housing cannot be removed while its population is in use.
            villageEvents(this.scene).emit('messageRequested', error || 'Could not remove the building.');
        }

        this.exitBuildingRemoveMode();
    }

    private updateBuildingPreview(pointer: Phaser.Input.Pointer): void {
        // Convert screen coordinates to world coordinates
        const worldPoint = this.worldCamera.getWorldPoint(pointer.x, pointer.y);

        // Convert world coordinates to tile coordinates
        const tilePos = isoToTile(worldPoint.x, worldPoint.y);

        // Snap to isometric grid
        const isoCoords = tileToIso(tilePos.x, tilePos.y);

        // Create or update building preview
        if (!this.buildingPreview) {
            this.buildingPreview = this.scene.add.image(isoCoords.isoX, isoCoords.isoY, 'building_' + this.currentBuildingId);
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
            this.currentBuildingWidth,
            this.currentBuildingHeight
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

    private async sendBuildingToBackend(x: number, y: number): Promise<number | null> {
        const mapId = this.map?.id;
        if (!mapId) {
            console.error('Map ID is null or undefined.');
            return null;
        }

        const result = await BuildingService.addPlayerBuilding({
            map_id: mapId,
            building_id: this.currentBuildingId,
            x: x,
            y: y,
        });
        if (result.error) {
            // Tell the player why the backend refused, for example not enough population.
            villageEvents(this.scene).emit('messageRequested', result.error);
        }
        return result.playerBuildingId;
    }

    private async placeBuildingAtMouse(input: Phaser.Input.InputPlugin): Promise<void> {
        // Update the preview one more time to ensure we have the latest state
        this.updateBuildingPreview(input.activePointer);

        const mapId = this.map?.id;
        const footprint = this.previewFootprint;
        if (!this.buildingPreview || !mapId || !footprint) {
            return;
        }
        if (this.placementIssue) {
            villageEvents(this.scene).emit('messageRequested', describePlacementProblem(this.placementIssue));
            return;
        }

        // Re-check here as well as in the menu, since inventory may have changed
        // while the placement preview was open.
        if (!this.canAffordCurrentBuilding()) {
            return;
        }

        // Same for population: it changes when other buildings are built or removed.
        // The backend checks this too, this just avoids a pointless request.
        if (!this.hasPopulationForCurrentBuilding()) {
            villageEvents(this.scene).emit('messageRequested', 'Not enough population. Build housing first.');
            return;
        }

        // Send POST request to backend
        const createdPlayerBuildingId = await this.sendBuildingToBackend(footprint.x, footprint.y);

        if (createdPlayerBuildingId !== null) {
            villageStore(this.scene).set('playerInventories',
                await ItemService.getPlayerInventories(mapId));
            // Build the new player building record
            const newPlayerBuilding: PlayerBuilding = {
                id: createdPlayerBuildingId,
                building: {
                    id: this.currentBuildingId,
                    name: this.currentBuildingName,
                    image_url: '',
                    description: '',
                    width: this.currentBuildingWidth,
                    length: this.currentBuildingHeight,
                    building_category: '',
                },
                level: 1,
                x: footprint.x,
                y: footprint.y,
                building_current_production: null,
            };

            // Register in registry so overlap checks and tile clicks know the new building
            villageStore(this.scene).update("playerBuildings", buildings => [...buildings, newPlayerBuilding]);

            // Render via RenderService so the building is tracked and interactive
            this.worldLayer.buildingRenderer?.renderBuilding(newPlayerBuilding);

            // A new building uses population, or adds it when it is housing. This comes
            // after rendering so the building shows up without waiting for the request.
            await PopulationService.refresh(this.scene, mapId);
        }

        // Exit placement mode
        this.exitBuildingPlacementMode();
    }

    private startBuildingPlacement(building: BuildingWithDetails): void {
        this.buildingPlacementMode = true;
        this.currentBuildingId = building.id;
        this.currentBuildingName = building.name;
        this.currentBuildingWidth = building.width;
        this.currentBuildingHeight = building.length;
        this.currentBuildingCosts = building.costs || [];
        this.currentBuildingPopulationCost = populationCost(building);
    }

    private hasPopulationForCurrentBuilding(): boolean {
        // Unknown population (failed read) does not block: the backend decides.
        return canSupport(PopulationService.getCurrent(this.scene), this.currentBuildingPopulationCost);
    }

    private canAffordCurrentBuilding(): boolean {
        const inventories = villageStore(this.scene).get('playerInventories');
        return canAfford(this.currentBuildingCosts, inventories);
    }
}
