import Phaser from 'phaser';
import { WorldLayer } from './WorldLayer';
import { HUDLayer } from './HUDLayer';
import Camera = Phaser.Cameras.Scene2D.Camera;
import {PlacementController} from "../contexts/construction/ui/PlacementController";
import {BuildingClickController} from "../contexts/construction/ui/BuildingClickController";
import type { GameMap, Player } from '../net/protocol';
import { villageContext } from './villageContext';
import { pressedOnCanvas } from '../shared/ui/pointer';


export class GameScene extends Phaser.Scene {
  private player: Player;
  private cameraDragStartX = 0;
  private cameraDragStartY = 0;
  private worldLayer!: WorldLayer;
  private hudLayer!: HUDLayer;
  private worldCamera!: Camera;
  private hudCamera!: Camera;
  private placementController: PlacementController | null = null;
  private buildingClickController: BuildingClickController | null = null;

  constructor(player: Player, private readonly selectedMap?: GameMap) {
    super({ key: 'GameScene' });
    this.player = player;
  }

  preload() {
    this.worldLayer = new WorldLayer(this, this.selectedMap);
    this.worldLayer.preload();
  }

  create() {
    // One use-case context for the village, shared by the menus and the controllers.
    const context = villageContext(this);
    this.worldLayer.create();
    this.worldCamera = this.cameras.main;
    this.hudLayer = new HUDLayer(this, this.player, context);
    this.hudLayer.create();

    this.hudCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, 'HUDCamera');

    this.worldLayer.initialize();

    this.setupCameraControls();

    this.placementController = new PlacementController(this, this.worldLayer.getLayer(), this.worldCamera, context);
    this.buildingClickController = new BuildingClickController(this, context);
  }

    private setupCameraControls(): void {
    // Enable camera drag with mouse
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isPointerBusy() || !pressedOnCanvas(pointer, this.game.canvas)) {
        return;
      }
      this.cameraDragStartX = pointer.x;
      this.cameraDragStartY = pointer.y;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      // A drag that began on a menu or toolbar does not move the camera.
      if (pointer.isDown && !this.isPointerBusy() && pressedOnCanvas(pointer, this.game.canvas)) {
        const deltaX = pointer.x - this.cameraDragStartX;
        const deltaY = pointer.y - this.cameraDragStartY;

        this.worldCamera.scrollX -= deltaX;
        this.worldCamera.scrollY -= deltaY;

        this.cameraDragStartX = pointer.x;
        this.cameraDragStartY = pointer.y;
      }
    });

    // Zoom with mouse wheel
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gameObjects: unknown, _deltaX: number, deltaY: number) => {
      const zoomDelta = deltaY > 0 ? -0.1 : 0.1;
      const newZoom = Phaser.Math.Clamp(this.worldCamera.zoom + zoomDelta, 0.5, 2);
      this.worldCamera.setZoom(newZoom);
    });

    this.hudCamera.setScroll(0, 0);
    this.worldCamera.ignore(this.hudLayer.getLayer());
    this.hudCamera.ignore(this.worldLayer.getLayer());
  }

  // While placing or removing, a click is for that and the camera stays put.
  private isPointerBusy(): boolean {
    return Boolean(this.placementController?.active || this.buildingClickController?.removeModeActive);
  }

  update(): void {
    // Game update loop
  }
}
