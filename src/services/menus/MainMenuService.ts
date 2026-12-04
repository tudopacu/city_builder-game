import Phaser from 'phaser';
import { MenuView, menuButton } from './MenuView';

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
        bar.append(build, world, remove);
        this.view.root.append(bar);
    }
}
