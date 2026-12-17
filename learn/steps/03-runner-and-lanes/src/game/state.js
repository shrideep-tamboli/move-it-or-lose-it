// The game's shared state. For now we're always running; menus and game over come in step 7.
import { START_SPEED } from '../config.js';

export const game = {
  state: 'playing',
  d: 0,                // distance run so far
  speed: START_SPEED,
};

// Can the player move their runner right now?
export const controlsActive = () => game.state === 'playing';
