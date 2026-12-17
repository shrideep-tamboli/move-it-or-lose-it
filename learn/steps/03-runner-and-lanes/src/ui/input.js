// Keyboard input. Step 3: left / right switch lanes.
import { runners, moveLane } from '../game/runner.js';

const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };

export function setupInput() {
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const action = KEYS[k];
    if (!action) return;
    e.preventDefault();          // stop arrow keys from scrolling the page
    if (e.repeat) return;        // holding a key down shouldn't repeat the move
    const r = runners[0];
    if (action === 'left') moveLane(r, -1);
    else moveLane(r, 1);
  });
}
