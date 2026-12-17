// Keyboard and button input. Step 10: + recalibrate (button or C key).
import { game } from '../game/state.js';
import { runners, moveLane, jump, roll } from '../game/runner.js';
import { startRun, startCountdown, togglePause, primaryAction } from '../game/game.js';
import { startCamera, beginCalibration, visionReady } from '../vision/vision.js';
import { unlockAudio } from '../audio.js';
import { toast } from './dom.js';

const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ArrowDown: 'roll', s: 'roll' };

// Buttons in the HTML say data-action="..."; this table says what each one does.
const BUTTONS = {
  camera: startCamera,
  keyboard: () => { game.mode = 'keyboard'; startRun(); toast('← → switch lanes · ↑ / Space jump · ↓ roll · P pause', 4500); },
  run: startRun,
  resume: startCountdown,
  recalibrate: () => { if (visionReady()) beginCalibration(); else toast('Start with the camera to calibrate'); },
};

export function setupInput() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !BUTTONS[btn.dataset.action]) return;
    unlockAudio();
    BUTTONS[btn.dataset.action]();
    btn.blur();
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();
    const action = KEYS[k], r = runners[0];
    if (action === 'left') moveLane(r, -1);
    else if (action === 'right') moveLane(r, 1);
    else if (action === 'jump') jump(r);
    else if (action === 'roll') roll(r);
    else if (k === ' ' || k === 'Enter') primaryAction();
    else if (k === 'p' || k === 'Escape') togglePause();
    else if (k === 'c' && visionReady()) beginCalibration();
  });
}
