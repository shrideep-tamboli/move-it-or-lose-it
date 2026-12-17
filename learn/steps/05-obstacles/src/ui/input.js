// Keyboard input. Step 4: lanes, jump and roll.
import { runners, moveLane, jump, roll } from '../game/runner.js';

const KEYS = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'jump', w: 'jump', ' ': 'jump', ArrowDown: 'roll', s: 'roll',
};

export function setupInput() {
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const action = KEYS[k];
    if (!action) return;
    e.preventDefault();
    if (e.repeat) return;
    const r = runners[0];
    if (action === 'left') moveLane(r, -1);
    else if (action === 'right') moveLane(r, 1);
    else if (action === 'jump') jump(r);
    else roll(r);
  });
}
