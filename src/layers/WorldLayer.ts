import Phaser from 'phaser';
import { MapService } from '../services/MapService';
import { ImagePreloadingService } from '../services/ImagePreloadingService';
import { BuildingService } from '../services/BuildingService';
import { ItemService } from '../services/ItemService';
import { RoadService } from '../services/RoadService';
import { PopulationService } from '../services/PopulationService';
import Layer = Phaser.GameObjects.Layer;
import {Item} from "../models/Item";
import {MapRenderer} from "../renders/MapRenderer";
import {BuildingRenderer} from "../renders/BuildingRenderer";
import {GameMap} from "../models/GameMap";
import {villageStore} from "../application/villageStore";

export class WorldLayer {
  private layer!: Layer;
  public items: Item[] = [];
  public mapService: MapService | null = null;
  public imagePreloadingService: ImagePreloadingService | null = null;
  public mapRenderer: MapRenderer | null = null;
  public buildingRenderer: BuildingRenderer | null = null;

  constructor(
      private scene: Phaser.Scene,
      private readonly selectedMap?: GameMap,
  ) {}

  public getLayer(): Layer {
    return this.layer;
  }

  public create(): void {
    this.layer = this.scene.add.layer();
    this.mapService = new MapService(this.scene)
    this.mapRenderer = new MapRenderer(this.scene, this.layer)
    this.buildingRenderer = new BuildingRenderer(this.scene, this.layer)
    this.imagePreloadingService = new ImagePreloadingService(this.scene);
  }

  public async initialize(): Promise<void> {

    //todo: add loading screen
    //load game data
    await this.loadBuildings();
    await this.loadItems();

    //load player data
    const map = this.selectedMap ?? await this.loadFirstMap();
    await this.loadRoads(map.id);
    await this.loadPlayerBuildings(map.id);
    villageStore(this.scene).set("map", map);
    await this.loadPlayerInventories(map.id);
    await PopulationService.refresh(this.scene, map.id);

    //loading assets
    this.imagePreloadingService?.loadMap();

    //render game
    this.scene.load.once('complete', () => {
      this.mapRenderer?.renderMap();
      this.buildingRenderer?.renderPlayerBuildings();
    });
    this.imagePreloadingService?.load();
  }

  private async loadFirstMap(): Promise<GameMap> {
    const first = await MapService.getFirstMap();
    if (!first) throw new Error("No village map is available.");
    return MapService.getMap(first.id);
  }

  private async loadBuildings(): Promise<void> {
      villageStore(this.scene).set("buildings", await BuildingService.getBuildings());
  }

  private async loadItems(): Promise<void> {
    villageStore(this.scene).set("items", await ItemService.getItems());
  }

  private async loadPlayerInventories(mapId: number): Promise<void> {
    villageStore(this.scene).set("playerInventories", await ItemService.getPlayerInventories(mapId));
  }

  private async loadPlayerBuildings(mapId: number): Promise<void> {
    villageStore(this.scene).set("playerBuildings", await BuildingService.getPlayerBuildings(mapId));
  }

  private async loadRoads(mapId: number): Promise<void> {
    villageStore(this.scene).set("roads", await RoadService.getRoads(mapId));
  }

  public preload(): void {}
}
