// Keyboard and button input. (Body input lives in vision/gestures.js — both call the same runner actions.)
import { PLAYER_COUNT } from '../config.js';
import { game } from '../game/state.js';
import { runners, moveLane, jump, roll, changeCharacter } from '../game/runner.js';
import { saveCharacters } from '../config.js';
import * as screens from './screens.js';
import { setQuality } from '../world/post.js';
import { startRun, startCountdown, togglePause, primaryAction, resetWins, resetRun, rideBoard, setRunMode } from '../game/game.js';
import { names, setName, checkName } from '../progress.js';
import { fetchBoard } from '../leaderboard.js';
import { setBotMode } from '../game/game.js';
import { setBotLevel } from '../game/bot.js';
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

const BOT_KEY_HELP = '← → or A D switch lanes · ↑ / W jump · ↓ / S roll · E hoverboard · P pause';

function recalibrate() {
  if (game.mode === 'camera' && visionReady()) beginCalibration();
  else toast('Start with the camera to calibrate');
}

// Everyone needs a usable name before a run (it goes on the leaderboard and the results).
function namesReady() {
  for (let i = 0; i < (game.bot ? 1 : PLAYER_COUNT); i++) {
    const input = document.getElementById('name' + i);
    const res = checkName(input ? input.value : names[i]);
    if (res.error) {
      toast((PLAYER_COUNT === 2 ? `P${i + 1}: ` : '') + res.error, 2600);
      input?.focus(); input?.classList.add('bad');
      return false;
    }
    setName(i, res.name);
  }
  if (!game.bot && PLAYER_COUNT === 2 && names[0].toLowerCase() === names[1].toLowerCase()) {
    toast('The two players need different names', 2600);
    document.getElementById('name1')?.focus();
    return false;
  }
  return true;
}
function openLeaderboard(view) {
  const id = screens.leaderboardScreen(view);
  fetchBoard(id).then(res => screens.fillLeaderboard(id, res));
}

const BUTTONS = {
  music: (btn) => {
    setMusicEnabled(!musicEnabled());
    btn.textContent = `Music ${musicEnabled() ? 'On' : 'Off'}`;
    btn.classList.toggle('on', musicEnabled());
    btn.setAttribute('aria-pressed', String(musicEnabled()));
  },
  camera: () => { if (namesReady()) { setBotMode(false); startCamera(); }; },
  keyboard: () => { if (!namesReady()) return; setBotMode(false); game.mode = 'keyboard'; startRun(); toast(KEY_HELP, 4500); },
  runmode: (btn) => { setRunMode(btn.dataset.m); resetRun(); screens.menu(); },
  leaderboard: () => openLeaderboard({ duo: PLAYER_COUNT === 2, daily: game.runMode === 'daily', camera: true }),
  lbtab: (btn) => {
    const view = { ...screens.lbState() };
    if (btn.dataset.duo != null) view.duo = btn.dataset.duo === '1';
    if (btn.dataset.daily != null) view.daily = btn.dataset.daily === '1';
    if (btn.dataset.camera != null) view.camera = btn.dataset.camera === '1';
    openLeaderboard(view);
  },
  botCamera: () => { setBotMode(true); if (namesReady()) startCamera(); },
  botKeyboard: () => { setBotMode(true); if (!namesReady()) return; game.mode = 'keyboard'; startRun(); toast(BOT_KEY_HELP, 4500); },
  botLevel: (btn) => { setBotLevel(btn.dataset.level); screens.menu(); },
  run: startRun,
  resume: startCountdown,
  recalibrate,
  resetWins: () => { resetWins(); toast('Win counter reset'); },
  pick: (btn) => { changeCharacter(+btn.dataset.player, btn.dataset.char); saveCharacters(); screens.menu(); },
  menu: () => { game.state = 'menu'; resetRun(); screens.menu(); },
  quality: (btn) => { setQuality(btn.dataset.q); screens.menu(); },
};

let lastKeyHint = -Infinity;

export function setupInput() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !BUTTONS[btn.dataset.action]) return;
    unlockAudio();
    BUTTONS[btn.dataset.action](btn);
    btn.blur();
  });

  // Names are saved as they're typed.
  document.addEventListener('input', (e) => {
    const m = /^name(\d)$/.exec(e.target.id || '');
    if (!m) return;
    e.target.classList.remove('bad');
    setName(+m[1], e.target.value);
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.target.tagName === 'SELECT') return;
    if (e.target.closest?.('input, textarea')) {            // typing a name: no game keys
      if (k === 'Enter') e.target.blur();
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();
    // Camera runs are body-controlled only, so the Body leaderboard can't be won with the keyboard.
    // Pause (P / Esc) and recalibrate (C) still work; so does Space to start or resume.
    const bodyRun = game.mode === 'camera';
    if (bodyRun && (KEYS[k] || ((k === ' ' || k === 'Enter') && game.state === 'playing'))) {
      if (game.state === 'playing' && performance.now() - lastKeyHint > 4000) {
        lastKeyHint = performance.now();
        toast('Camera run: move with your body · keyboard steering is off', 2200);
      }
      return;
    }
    if (KEYS[k]) {
      const [i, action] = KEYS[k], r = runners[game.bot ? 0 : i];   // against the bot, both key sets drive you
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
