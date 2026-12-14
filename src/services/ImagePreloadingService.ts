import Phaser from 'phaser';
import { TILE_FRAME_HEIGHT, TILE_FRAME_WIDTH } from "../render/isoProjection";
import { mapTextureKey } from "../contexts/villageMap/ui/MapRenderer";
import {CONFIG} from "../configuration";
import {villageStore} from "../application/villageStore";

export class ImagePreloadingService {
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public load(): void {
    console.log('Loading assets...');
    const buildings = villageStore(this.scene).get('buildings');
    const items = villageStore(this.scene).get('items');
    const roads = villageStore(this.scene).get('roads');

    const assets = [
      ...this.parseAssets(buildings, 'building'),
      ...this.parseAssets(items, 'item'),
      ...this.parseAssets(roads, 'road'),
    ];

    assets.forEach(asset => {
      this.scene.load.image(`${asset.type}_${asset.id}`, CONFIG.cdnUrl + asset.image_url);
    });

    this.scene.load.start();
  }

  public loadMap(): void {
    const map = villageStore(this.scene).get('map');
    if (!map) {
      console.error('No village map to load the tiles for.');
      return;
    }
    const image = map.image_url || '/images/maps/grass_water_and_rocks.png';

    this.scene.load.spritesheet(mapTextureKey(map.id), CONFIG.cdnUrl + image, {
      frameWidth: TILE_FRAME_WIDTH,
      frameHeight: TILE_FRAME_HEIGHT,
    });
  }

  private parseAssets(data: { id: number; image_url?: string | null }[], type: string): { type: string; id: number; image_url: string }[] {
    return data.flatMap(item => item.id && item.image_url
      ? [{ type, id: item.id, image_url: item.image_url }]
      : []);
  }
}
