import type { GameMap, Player } from '../net/protocol';

/** What startGame needs: the signed-in player and, optionally, the village to open. */
export interface GameConfig {
  map?: GameMap;
  player: Player;
}
