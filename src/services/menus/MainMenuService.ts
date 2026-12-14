import Phaser from 'phaser';
import { MenuView, menuButton } from '../../shared/ui/MenuView';
import {villageEvents} from "../../shared/villageEvents";

export class MainMenuService {
    constructor(private scene: Phaser.Scene, private view: MenuView) {}

    public createMenu(): void {
        const bar = document.createElement('nav');
        bar.className = 'village-toolbar';
        bar.setAttribute('aria-label', 'Village actions');
        const build = menuButton('Build', () => villageEvents(this.scene).emit('buildMenuRequested'), true);
        const world = menuButton('World Map', () => {
            location.hash = 'world-map';
            location.reload();
        });
        // The standalone World Map is available on the game page.
        world.hidden = !document.getElementById('world-map');
        const remove = menuButton('Remove', () => {
            this.view.close();
            villageEvents(this.scene).emit('removeModeRequested');
        });
        bar.append(build, world, remove);
        this.view.root.append(bar);
    }
}
