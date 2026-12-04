//todo migrate all to models

import { GameMap } from "../models/GameMap";
import {Player} from "../models/Player";

/**
 * Game configuration interface
 */
export interface GameConfig {
  map?: GameMap;
  player: Player;
  /** @deprecated The browser sends the existing login cookie with API requests. */
  authCookie?: string;
}
