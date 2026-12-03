//todo migrate all to models

import {Player} from "../models/Player";

/**
 * Game configuration interface
 */
export interface GameConfig {
  player: Player;
  /** @deprecated The browser sends the existing login cookie with API requests. */
  authCookie?: string;
}
