import {tileToIso, TILE_FRAME_WIDTH} from "../../../render/isoProjection";
import {villageStore} from "../../../shared/villageStore";
import {villageEvents} from "../../../shared/villageEvents";
import {pressedOnCanvas} from "../../../shared/ui/pointer";
import type { Terrain } from '../../../net/protocol';

/** Texture key of a village map's tile sheet. */
export const mapTextureKey = (mapId: number): string => `map_${mapId}`;

export class MapRenderer {
    constructor(
        private scene: Phaser.Scene,
        private layer: Phaser.GameObjects.Layer
    ) {}

    public async renderMap(): Promise<void> {
        const map = villageStore(this.scene).get("map");

        if (!map) {
            console.error("No map data available to render the map.");
            return;
        }

        const terrains = map.terrains;
        const textureKey = mapTextureKey(map.id);

        if (!terrains) {
            console.error("No terrain data available to render the map.");
            return;
        }

        const centerTileX = (map.width - 1) / 2;
        const centerTileY = (map.length - 1) / 2;
        const { isoX: centerIsoX, isoY: centerIsoY } = tileToIso(centerTileX, centerTileY);
        this.scene.cameras.main.centerOn(centerIsoX, centerIsoY);

        const sheet = this.scene.textures.get(textureKey).getSourceImage();
        const columns = Math.floor(sheet.width / TILE_FRAME_WIDTH);
        // Keep the API order: later terrain rows paint over earlier cells.
        terrains.forEach(tile => {
            const { isoX, isoY } = tileToIso(tile.x, tile.y);

            const frameIndex = tile.set_y * columns + tile.set_x;
            const tileImg = this.scene.add.image(isoX, isoY, textureKey, frameIndex);
            tileImg.setOrigin(0.5, 1);

            tileImg.setInteractive();
            tileImg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
                if (!pressedOnCanvas(pointer, this.scene.game.canvas)) return;
                const liveMap = villageStore(this.scene).get("map");
                const liveTile: Terrain = liveMap?.terrains.find(t => t.x === tile.x && t.y === tile.y) ?? tile;
                villageEvents(this.scene).emit('tileClicked', liveTile);
            });

            this.layer.add(tileImg);
        });
    }
}
