import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { GameConfig } from './GameConfig';
import { MapService } from '../contexts/villageMap/api/MapService';
import { mountWorldMap } from '../contexts/worldMap/ui/worldMap';
import { PlayerService } from '../contexts/player/api/PlayerService';

declare const __webpack_public_path__: string;

let closeWorldMap: (() => void) | undefined;

/**
 * Initialize and start the city builder game
 * @param config Game configuration including player info
 */
export function startGame(config: GameConfig): Phaser.Game {

  // Embedded games load the same controls stylesheet beside the game bundle.
  if (!document.getElementById('portal-controls')) {
    const stylesheet = document.createElement('link');
    stylesheet.id = 'portal-controls';
    stylesheet.rel = 'stylesheet';
    stylesheet.href = __webpack_public_path__ + 'assets/portal/controls.css';
    document.head.append(stylesheet);
  }
  const worldMap = document.getElementById('world-map');
  if (worldMap) {
    closeWorldMap?.();
    worldMap.hidden = true;
    document.getElementById('game-container')!.hidden = false;
    document.body.classList.add('playing');
    window.addEventListener('hashchange', () => location.reload(), { once: true });
  }
  const gameScene = new GameScene(config.player, config.map);

  const phaserConfig: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: 3840,
    height: 2160,
    parent: 'game-container',
    backgroundColor: '#2d2d2d',
    scene: gameScene,
    physics: {
      default: 'arcade',
      arcade: {
        gravity: {x: 0, y: 0},
        debug: false,
      },
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  };

  return new Phaser.Game(phaserConfig);
}

export { GameConfig } from './GameConfig';

declare global {
  interface Window {
    startCityBuilderGame: typeof startGame;
  }
}

window.startCityBuilderGame = startGame;
const worldMap = document.getElementById('world-map');
if (worldMap) {
  closeWorldMap = mountWorldMap(worldMap, async (village, signal) => {
    const [player, map] = await Promise.all([PlayerService.getCurrentPlayer(), MapService.getMap(village.id, signal)]);
    if (!signal.aborted) {
      document.title = map.name + ' | Rise of Epochs';
      startGame({ player, map });
    }
  });
}
