import Phaser from 'phaser';
import { MenuView, menuButton } from './MenuView';

import { ResearchMenuService } from './ResearchMenuService';

export class MainMenuService {
    constructor(private scene: Phaser.Scene, private view: MenuView) {}

    public createMenu(): void {
        const bar = document.createElement('nav');
        bar.className = 'village-toolbar';
        bar.setAttribute('aria-label', 'Village actions');
        const build = menuButton('Build', () => this.scene.events.emit('buildButtonClicked'), true);
        const world = menuButton('World Map', () => {
            location.hash = 'atlas';
            location.reload();
        });
        // The standalone atlas is available on the game page.
        world.hidden = !document.getElementById('atlas');
        const remove = menuButton('Remove', () => {
            this.view.close();
            this.scene.events.emit('removeButtonClicked');
        });
        const research = new ResearchMenuService(this.scene, this.view);
        bar.append(build, menuButton('Research', () => research.open()), world, remove);
        this.view.root.append(bar);
    }
}
