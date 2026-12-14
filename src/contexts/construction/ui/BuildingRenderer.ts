import {tileToIso} from "../../../render/isoProjection";
import {footprintOf, frontCorner} from "../../../shared/footprint";
import {isReady} from "../../production/domain/production";
import {villageStore} from "../../../shared/villageStore";
import {villageEvents} from "../../../shared/villageEvents";
import {clickedOnCanvas} from "../../../shared/ui/pointer";
import type { PlayerBuilding } from '../../../net/protocol';

const BUILDING_LABEL_OFFSET_Y = 10;

interface BuildingObjects {
    image: Phaser.GameObjects.Image;
    label: Phaser.GameObjects.Text;
    productionMarker: Phaser.GameObjects.Text;
}

export class BuildingRenderer {

    private buildingObjects: Map<number, BuildingObjects> = new Map();
    private productionStatusTimer: Phaser.Time.TimerEvent | null = null;

    constructor(
        private scene: Phaser.Scene,
        private layer: Phaser.GameObjects.Layer
    ) {
        villageEvents(this.scene).on('buildingPlaced', playerBuilding => this.renderBuilding(playerBuilding));
        villageEvents(this.scene).on('buildingRemoved', id => this.removeBuildingObjects(id));
        villageEvents(this.scene).on('productionCollected', () => this.refreshProductionMarkers());
        villageEvents(this.scene).on('productionStarted', () => this.refreshProductionMarkers());
    }

    public renderPlayerBuildings(): void {
        const playerBuildings = villageStore(this.scene).get("playerBuildings");
        playerBuildings.forEach(playerBuilding => {
            this.renderBuilding(playerBuilding);
        });

        // A job becomes ready when its end time passes, so check the markers every second.
        if (!this.productionStatusTimer) {
            this.productionStatusTimer = this.scene.time.addEvent({
                delay: 1000,
                loop: true,
                callback: () => this.refreshProductionMarkers(),
            });
        }
    }

    public renderBuilding(playerBuilding: PlayerBuilding): void {
        // The sprite stands on the front tile of the footprint, so it covers the
        // same tiles the server considers occupied.
        const front = frontCorner(footprintOf(playerBuilding));
        const { isoX, isoY } = tileToIso(front.x, front.y);

        const buildingImage = this.scene.add.image(isoX, isoY, 'building_' + playerBuilding.building.id);
        buildingImage.setOrigin(0.5, 1);
        buildingImage.setDepth(isoY);
        buildingImage.setInteractive();
        buildingImage.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (!clickedOnCanvas(pointer, this.scene.game.canvas)) return;
            const pointerMovement = Phaser.Math.Distance.Between(
                pointer.downX,
                pointer.downY,
                pointer.x,
                pointer.y,
            );
            if (pointerMovement > 6) return;

            villageEvents(this.scene).emit('buildingClicked', playerBuilding.id);
        });

        const text = this.scene.add.text(isoX, isoY - BUILDING_LABEL_OFFSET_Y, playerBuilding.building.name, {
            fontSize: '12px',
            color: '#ffffff',
            backgroundColor: '#000000',
            padding: { x: 3, y: 2 },
        });
        text.setOrigin(0.5, 1);
        text.setDepth(isoY + 1);

        const productionMarker = this.scene.add.text(isoX, isoY - buildingImage.height, '!', {
            fontSize: '28px',
            color: '#ff0000',
            fontStyle: 'bold',
        });
        productionMarker.setOrigin(0.5, 1);
        productionMarker.setDepth(isoY + 2);
        productionMarker.setVisible(this.hasReadyProduction(playerBuilding, Date.now()));

        this.layer.add([buildingImage, text, productionMarker]);
        this.buildingObjects.set(playerBuilding.id, { image: buildingImage, label: text, productionMarker });
    }

    public removeBuildingObjects(id: number): void {
        const objects = this.buildingObjects.get(id);
        if (objects) {
            objects.image.destroy();
            objects.label.destroy();
            objects.productionMarker.destroy();
            this.buildingObjects.delete(id);
        }
    }

    public refreshProductionMarkers(): void {
        const playerBuildings = villageStore(this.scene).get('playerBuildings');
        const now = Date.now();
        playerBuildings.forEach(playerBuilding => {
            this.buildingObjects.get(playerBuilding.id)?.productionMarker.setVisible(
                this.hasReadyProduction(playerBuilding, now),
            );
        });
    }

    private hasReadyProduction(playerBuilding: PlayerBuilding, now: number): boolean {
        const production = playerBuilding.building_current_production;
        return production !== null && isReady(production, now);
    }
}
