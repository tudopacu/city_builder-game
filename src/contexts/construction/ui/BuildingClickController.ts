import Phaser from "phaser";
import {villageStore} from "../../../shared/villageStore";
import {buildingAt, isStorage} from "../domain/construction";
import type {Terrain} from "../../../net/protocol";
import {villageEvents} from "../../../shared/villageEvents";
import type {VillageContext} from "../../../shared/villageContext";
import {removeBuilding} from "../application/construction";

// SVG data URL for a red X cursor (32x32, hotspot at center 16,16)
const REMOVE_CURSOR =
    `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E` +
    `%3Cline x1='4' y1='4' x2='28' y2='28' stroke='%23ff0000' stroke-width='3' stroke-linecap='round'/%3E` +
    `%3Cline x1='28' y1='4' x2='4' y2='28' stroke='%23ff0000' stroke-width='3' stroke-linecap='round'/%3E` +
    `%3C/svg%3E") 16 16, crosshair`;

/**
 * What a click on a building does: in remove mode it removes the building,
 * otherwise it opens the storage menu or the production menu. A click on any
 * tile a building covers counts as a click on that building.
 */
export class BuildingClickController {

    private removeMode = false;

    constructor(private scene: Phaser.Scene, private context: VillageContext) {
        this.scene.input.keyboard?.on('keydown-ESC', () => {
            if (this.removeMode) {
                this.exitRemoveMode();
            }
        });

        villageEvents(this.scene).on('removeModeRequested', () => {
            this.removeMode = true;
            this.scene.input.setDefaultCursor(REMOVE_CURSOR);
        });

        villageEvents(this.scene).on('tileClicked', (tile: Terrain) => {
            const playerBuildingId = buildingAt(villageStore(this.scene).get('playerBuildings'), tile);
            if (playerBuildingId !== null) {
                villageEvents(this.scene).emit('buildingClicked', playerBuildingId);
            }
        });

        villageEvents(this.scene).on('buildingClicked', (playerBuildingId: number) => {
            if (!Number.isInteger(playerBuildingId) || playerBuildingId <= 0) {
                return;
            }
            if (this.removeMode) {
                void this.remove(playerBuildingId);
            } else {
                this.openMenu(playerBuildingId);
            }
        });
    }

    /** True while the next click on a building removes it. The camera does not drag then. */
    public get removeModeActive(): boolean {
        return this.removeMode;
    }

    private exitRemoveMode(): void {
        this.removeMode = false;
        this.scene.input.setDefaultCursor('default');
    }

    private async remove(playerBuildingId: number): Promise<void> {
        const outcome = await removeBuilding(this.context, playerBuildingId);
        if (!outcome.ok) {
            // For example: housing cannot be removed while its population is in use.
            villageEvents(this.scene).emit('messageRequested', outcome.message);
        }
        this.exitRemoveMode();
    }

    private openMenu(playerBuildingId: number): void {
        const clicked = villageStore(this.scene).get('playerBuildings')
            .find(building => building.id === playerBuildingId);
        if (clicked && isStorage(clicked.building)) {
            villageEvents(this.scene).emit('storageMenuRequested', playerBuildingId);
        } else {
            villageEvents(this.scene).emit('productionMenuRequested', playerBuildingId);
        }
    }
}
