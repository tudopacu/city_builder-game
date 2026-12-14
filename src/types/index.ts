import type { GameMap, Player } from '../net/protocol';
//todo migrate all to models


/**
 * Game configuration interface
 */
export interface GameConfig {
  map?: GameMap;
  player: Player;
}
