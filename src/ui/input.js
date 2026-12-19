// Keyboard and button input. (Body input lives in vision/gestures.js — both call the same runner actions.)
import { PLAYER_COUNT } from '../config.js';
import { game } from '../game/state.js';
import { runners, moveLane, jump, roll, changeCharacter } from '../game/runner.js';
import { saveCharacters } from '../config.js';
import * as screens from './screens.js';
import { setQuality } from '../world/post.js';
import { startRun, startCountdown, togglePause, primaryAction, resetWins, resetRun, rideBoard } from '../game/game.js';
import { startCamera, beginCalibration, visionReady } from '../vision/vision.js';
import { unlockAudio, musicEnabled, setMusicEnabled } from '../audio.js';
import { toast } from './dom.js';

// key → [player index, action]. In 1-player mode both key sets control the one runner.
const P2 = PLAYER_COUNT === 2 ? 1 : 0;
const KEYS = {
  a: [0, 'left'], d: [0, 'right'], w: [0, 'jump'], s: [0, 'roll'], e: [0, 'board'],
  ArrowLeft: [P2, 'left'], ArrowRight: [P2, 'right'], ArrowUp: [P2, 'jump'], ArrowDown: [P2, 'roll'], Shift: [P2, 'board'],
};
const KEY_HELP = PLAYER_COUNT === 2
  ? 'P1: A D W S, E board  ·  P2: ← → ↑ ↓, Shift board  ·  P pause'
  : '← → switch lanes · ↑ / Space jump · ↓ roll · E hoverboard · P pause';

function recalibrate() {
  if (game.mode === 'camera' && visionReady()) beginCalibration();
  else toast('Start with the camera to calibrate');
}

const BUTTONS = {
  music: (btn) => {
    setMusicEnabled(!musicEnabled());
    btn.textContent = `Music ${musicEnabled() ? 'On' : 'Off'}`;
    btn.classList.toggle('on', musicEnabled());
    btn.setAttribute('aria-pressed', String(musicEnabled()));
  },
  camera: startCamera,
  keyboard: () => { game.mode = 'keyboard'; startRun(); toast(KEY_HELP, 4500); },
  run: startRun,
  resume: startCountdown,
  recalibrate,
  resetWins: () => { resetWins(); toast('Win counter reset'); },
  pick: (btn) => { changeCharacter(+btn.dataset.player, btn.dataset.char); saveCharacters(); screens.menu(); },
  menu: () => { game.state = 'menu'; resetRun(); screens.menu(); },
  quality: (btn) => { setQuality(btn.dataset.q); screens.menu(); },
};

export function setupInput() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !BUTTONS[btn.dataset.action]) return;
    unlockAudio();
    BUTTONS[btn.dataset.action](btn);
    btn.blur();
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.target.tagName === 'SELECT') return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();
    if (KEYS[k]) {
      const [i, action] = KEYS[k], r = runners[i];
      if (action === 'left') moveLane(r, -1);
      else if (action === 'right') moveLane(r, 1);
      else if (action === 'jump') jump(r);
      else if (action === 'board') rideBoard(r);
      else roll(r);
    } else if (k === ' ' || k === 'Enter') primaryAction();
    else if (k === 'p' || k === 'Escape') togglePause();
    else if (k === 'c') { if (game.mode === 'camera' && visionReady()) beginCalibration(); }
  });
}
