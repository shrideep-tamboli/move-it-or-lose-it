// Keyboard input. Step 6: lanes, jump, roll — and Space starts / restarts the run.
import { runners, moveLane, jump, roll } from '../game/runner.js';
import { primaryAction } from '../game/game.js';
import { unlockAudio } from '../audio.js';

const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ArrowDown: 'roll', s: 'roll' };

export function setupInput() {
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();               // browsers only allow sound after the player presses something
    const action = KEYS[k], r = runners[0];
    if (action === 'left') moveLane(r, -1);
    else if (action === 'right') moveLane(r, 1);
    else if (action === 'jump') jump(r);
    else if (action === 'roll') roll(r);
    else if (k === ' ' || k === 'Enter') primaryAction();
  });
}
