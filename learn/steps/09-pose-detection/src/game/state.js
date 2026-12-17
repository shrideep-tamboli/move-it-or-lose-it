// The game's shared state. Every other game module reads/writes this object.
import { START_SPEED } from '../config.js';

// state goes: menu → (loading → calibrating →) ready → countdown → playing → crashed → over
//             with side trips to paused (P key) and lost (a player left the camera view).
export const game = {
  state: 'menu',
  mode: 'keyboard',      // 'keyboard' or 'camera'
  d: 0,                  // distance run so far (all runners share it)
  speed: START_SPEED,
  countdown: 0,
  lastCount: 4,
  crashT: 0,             // seconds since the crash (to let the fall animation play)
  losers: [],            // indices of runners who crashed
  score: 0,              // 1-player score
  headline: '',          // 2-player result text
};

// Can the player move their runner right now?
export const controlsActive = () => ['ready', 'countdown', 'playing'].includes(game.state);
