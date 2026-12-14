import Phaser from 'phaser';
import {MainMenuService} from "../services/menus/MainMenuService";
import Layer = Phaser.GameObjects.Layer;
import {BuildingsMenuService} from "../contexts/construction/ui/BuildingsMenuService";
import {ProductionMenuService} from "../contexts/production/ui/ProductionMenuService";
import {StorageMenuService} from "../contexts/storage/ui/StorageMenuService";
import { currentPopulation } from "../contexts/population/application/population";

import {MenuView, detail} from '../shared/ui/MenuView';
import {villageEvents} from "../shared/villageEvents";
import type { Player, Population } from '../net/protocol';
import type { VillageContext } from '../shared/villageContext';

export class HUDLayer {
  private layer!: Layer;
  private messageText: Phaser.GameObjects.Text | null = null;
  public mainMenuService: MainMenuService | null = null;
  public buildingsMenuService: BuildingsMenuService | null = null;
  public productionMenuService: ProductionMenuService | null = null;
  public storageMenuService: StorageMenuService | null = null;

  constructor(
      private scene: Phaser.Scene,
      private player: Player,
      private context: VillageContext,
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
    this.productionMenuService = new ProductionMenuService(this.scene, view, this.context);
    this.storageMenuService = new StorageMenuService(this.scene, view);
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
    updatePopulation(currentPopulation(this.scene));
    villageEvents(this.scene).on('populationChanged', updatePopulation);
    villageEvents(this.scene).on('messageRequested', showMessage);
    this.scene.events.once('shutdown', () => {
      villageEvents(this.scene).off('populationChanged', updatePopulation);
      villageEvents(this.scene).off('messageRequested', showMessage);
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
