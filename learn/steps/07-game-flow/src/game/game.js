// The game flow: starting a run, the countdown, moving the world, detecting crashes and ending the game.
import { START_SPEED, MAX_SPEED, ACCEL } from '../config.js';
import { game } from './state.js';
import { runners, resetRunner, updateRunner, jump } from './runner.js';
import { resetCourse, spawn, cleanup } from './course.js';
import { hitsObstacle, collectCoins } from './collisions.js';
import { scrollWorld } from '../world/environment.js';
import { sfx, unlockAudio } from '../audio.js';
import { bigText, hideCard } from '../ui/dom.js';
import * as screens from '../ui/screens.js';
import { store } from '../utils.js';

// Saved between games (in this browser only).
export const records = { best: store.get('bodyrush.best', 0) };

export function resetRun() {
  resetCourse();
  game.d = 0;
  game.speed = START_SPEED;
  game.losers = [];
  game.score = 0;
  for (const r of runners) resetRunner(r, 1);
  spawn();
}

export function startRun() {
  unlockAudio();
  resetRun();
  startCountdown();
}

export function startCountdown() {
  hideCard();
  game.state = 'countdown';
  game.countdown = 3;
  game.lastCount = 4;
}

export function togglePause() {
  if (game.state === 'playing') { game.state = 'paused'; screens.paused(); }
  else if (game.state === 'paused') startCountdown();
}

// Space / Enter
export function primaryAction() {
  if (game.state === 'ready' || game.state === 'over' || game.state === 'menu') startRun();
  else if (game.state === 'paused') startCountdown();
  else if (game.state === 'playing') jump(runners[0]);
}

function crash(crashedRunners) {
  game.state = 'crashed';
  game.crashT = 0;
  game.losers = crashedRunners.map(r => r.i);
  for (const r of crashedRunners) { r.crashed = true; r.vy = 5; r.rollT = 0; r.shake = 0.6; }
  sfx.crash();
}

function gameOver() {
  game.state = 'over';
  const isBest = game.score > records.best;
  if (isBest) { records.best = game.score; store.set('bodyrush.best', records.best); }
  screens.soloGameOver({ score: game.score, coins: runners[0].coins, best: records.best, isBest });
}

// Called once per frame by main.js.
export function update(dt) {
  // Freeze the runner while paused.
  if (game.state !== 'paused') for (const r of runners) updateRunner(r, dt);

  // menu → countdown → playing → crashed → over   (each state decides what happens this frame)
  if (game.state === 'countdown') {
    game.countdown -= dt;
    const n = Math.ceil(game.countdown);
    if (n !== game.lastCount && n > 0) { game.lastCount = n; bigText(String(n)); sfx.beep(); }
    if (game.countdown <= 0) { game.state = 'playing'; bigText('GO!', '#ffc531'); sfx.go(); }
  }

  if (game.state === 'playing') {
    game.speed = Math.min(MAX_SPEED, game.speed + ACCEL * dt);
    const dz = game.speed * dt;
    game.d += dz;
    scrollWorld(dz);
    spawn();
    const crashed = runners.filter(hitsObstacle);
    if (crashed.length) crash(crashed);
    else runners.forEach(collectCoins);
    cleanup();
    game.score = Math.floor(game.d) + runners[0].coins * 10;
  }

  if (game.state === 'crashed') {
    game.crashT += dt;
    if (game.crashT > 1.2) gameOver();
  }
}
