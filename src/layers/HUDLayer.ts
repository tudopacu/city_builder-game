import Phaser from 'phaser';
import { Player } from '../models/Player';
import {MainMenuService} from "../services/menus/MainMenuService";
import Layer = Phaser.GameObjects.Layer;
import {BuildingsMenuService} from "../services/menus/BuildingsMenuService";
import {ProductionMenuService} from "../services/menus/ProductionMenuService";
import {BuildingDetailsMenuService} from "../services/menus/BuildingDetailsMenuService";
import {POPULATION_CHANGED_EVENT, PopulationService, SHOW_MESSAGE_EVENT} from "../services/PopulationService";
import {Population} from "../models/Population";

import {MenuView, detail} from '../services/menus/MenuView';

export class HUDLayer {
  private layer!: Layer;
  private messageText: Phaser.GameObjects.Text | null = null;
  public mainMenuService: MainMenuService | null = null;
  public buildingsMenuService: BuildingsMenuService | null = null;
  public productionMenuService: ProductionMenuService | null = null;
  public buildingDetailsMenuService: BuildingDetailsMenuService | null = null;

  constructor(
      private scene: Phaser.Scene,
      private player: Player,
  ) {}

  public getLayer(): Layer {
    return this.layer;
  }

  public create(): void {
    this.layer = this.scene.add.layer();
    const view = new MenuView(this.scene.game.canvas.parentElement!);
    this.scene.events.once('shutdown', () => {
      view.close();
      view.root.remove();
    });
    this.mainMenuService = new MainMenuService(this.scene, view);
    this.buildingsMenuService = new BuildingsMenuService(this.scene, view);
    this.productionMenuService = new ProductionMenuService(this.scene, view);
    this.buildingDetailsMenuService = new BuildingDetailsMenuService(this.scene, view);
    this.mainMenuService.createMenu();
    this.createStatusBar(view.root);
  }

  private createStatusBar(root: HTMLElement): void {
    const bar = document.createElement('header');
    bar.className = 'village-status-bar';
    bar.setAttribute('aria-label', 'Village status');
    const name = detail(bar, `Player: ${this.player.username}`, 'village-player');
    name.title = this.player.username;
    const count = detail(bar, '', 'village-population');
    count.setAttribute('role', 'status');
    root.prepend(bar);

    const updatePopulation = (population: Population | null) => {
      count.textContent = population
        ? `Population: ${population.used}/${population.total} (${population.available} free)`
        : 'Population: unavailable';
      count.classList.toggle('shortage', population !== null && population.available <= 0);
    };
    const showMessage = (message: string) => this.showMessage(message, bar.offsetHeight + 8);
    updatePopulation(PopulationService.getCurrent(this.scene));
    this.scene.events.on(POPULATION_CHANGED_EVENT, updatePopulation);
    this.scene.events.on(SHOW_MESSAGE_EVENT, showMessage);
    this.scene.events.once('shutdown', () => {
      this.scene.events.off(POPULATION_CHANGED_EVENT, updatePopulation);
      this.scene.events.off(SHOW_MESSAGE_EVENT, showMessage);
    });
  }

  private showMessage(message: string, top: number): void {
    this.messageText?.destroy();

    this.messageText = this.scene.add.text(this.scene.scale.width / 2, top, message, {
      fontSize: '16px',
      fontFamily: 'Times New Roman, Times, serif',
      color: '#fff1c9',
      backgroundColor: '#7a2630',
      padding: { x: 10, y: 6 },
    }).setOrigin(0.5, 0);
    this.layer.add([this.messageText]);

    const shown = this.messageText;
    this.scene.time.delayedCall(4000, () => {
      shown.destroy();
      if (this.messageText === shown) {
        this.messageText = null;
      }
    });
  }
}
