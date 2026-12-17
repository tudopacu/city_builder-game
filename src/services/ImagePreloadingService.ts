import Phaser from 'phaser';
import { mapTextureKey, TILE_FRAME_HEIGHT, TILE_FRAME_WIDTH } from "../constants/constants";
import { GameMap } from "../models/GameMap";
import type { BuildingWithDetails, Item } from '../net/protocol';
import {CONFIG} from "../configuration";

export class ImagePreloadingService {
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public load(): void {
    console.log('Loading assets...');
    const buildings: BuildingWithDetails[] = this.scene.registry.get('buildings') || [];
    const items: Item[] = this.scene.registry.get('items') || [];
    const roads = this.scene.registry.get('roads') || [];

    const assets = [
      ...this.parseAssets(buildings, 'building'),
      ...this.parseAssets(items, 'item'),
      ...this.parseAssets(roads, 'road'),
    ];

    assets.forEach(asset => {
      this.scene.load.image(`${asset.type}_${asset.id}`, CONFIG.cdnUrl + asset.image_url);
    });

    for (const building of buildings) {
      for (const image of building.level_images ?? []) {
        this.scene.load.image(`building_${building.id}_level_${image.level}`, CONFIG.cdnUrl + image.image_url);
      }
    }
    this.scene.load.start();
  }

  public loadMap(): void {
    const map: GameMap = this.scene.registry.get('map');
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
