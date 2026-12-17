// The game flow: starting a run, the countdown, moving the world, detecting crashes and ending the game.
import { START_SPEED, MAX_SPEED, ACCEL, PLAYER_COUNT } from '../config.js';
import { game } from './state.js';
import { runners, resetRunner, updateRunner, jump } from './runner.js';
import { resetCourse, spawn, cleanup } from './course.js';
import { hitsObstacle, collectCoins } from './collisions.js';
import { scrollWorld } from '../world/environment.js';
import { people } from '../vision/tracking.js';
import { sfx, unlockAudio } from '../audio.js';
import { bigText, hideCard } from '../ui/dom.js';
import * as screens from '../ui/screens.js';
import { store } from '../utils.js';

// Saved between games (in this browser only).
export const records = {
  best: store.get('bodyrush.best', 0),
  wins: Object.assign({ p1: 0, p2: 0 }, store.get('bodyrush.duoWins', {})),
};

export function resetRun() {
  resetCourse();
  game.d = 0;
  game.speed = START_SPEED;
  game.losers = [];
  game.score = 0;
  for (const r of runners) {
    // With the camera, start each runner in the lane its player is standing in.
    const p = people[r.i];
    resetRunner(r, game.mode === 'camera' && p.base ? p.lane : 1);
  }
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
  if (game.state === 'ready' || game.state === 'over') startRun();
  else if (game.state === 'paused') startCountdown();
  else if (game.state === 'playing' && PLAYER_COUNT === 1) jump(runners[0]);
}

function crash(crashedRunners) {
  game.state = 'crashed';
  game.crashT = 0;
  game.losers = crashedRunners.map(r => r.i);
  for (const r of crashedRunners) { r.crashed = true; r.vy = 5; r.rollT = 0; r.shake = 0.6; }
  sfx.crash();
  if (PLAYER_COUNT === 2) {
    if (crashedRunners.length === 1) {
      const loser = crashedRunners[0].i, winner = loser === 0 ? 1 : 0;
      bigText('CRASH', '#ff5b61', [loser]);
      bigText('WIN!', '#38d97a', [winner]);
      setTimeout(sfx.win, 350);
    } else {
      bigText('CRASH', '#ff5b61');
    }
  }
}

function gameOver() {
  game.state = 'over';
  const camera = game.mode === 'camera';
  if (PLAYER_COUNT === 1) {
    const isBest = game.score > records.best;
    if (isBest) { records.best = game.score; store.set('bodyrush.best', records.best); }
    screens.soloGameOver({ score: game.score, coins: runners[0].coins, best: records.best, isBest, camera });
    return;
  }
  const winner = game.losers.length === 2 ? -1 : (game.losers[0] === 0 ? 1 : 0);
  if (winner >= 0) { records.wins[winner ? 'p2' : 'p1']++; store.set('bodyrush.duoWins', records.wins); }
  showDuoResult();
}

export function showDuoResult() {
  screens.duoGameOver({
    losers: game.losers,
    coins: runners.map(r => r.coins),
    wins: records.wins,
    distance: Math.floor(game.d),
    camera: game.mode === 'camera',
  });
}

export function resetWins() {
  records.wins.p1 = records.wins.p2 = 0;
  store.set('bodyrush.duoWins', records.wins);
  if (game.state === 'over') showDuoResult();
}

// Called once per frame by main.js.
export function update(dt, now) {
  // Camera mode: pause if a player walks out of view, resume when everyone is back.
  if (game.mode === 'camera' && people.every(p => p.base)) {
    const missing = people.filter(p => now - p.lastSeen > 700);
    if ((game.state === 'playing' || game.state === 'countdown') && missing.length) {
      game.state = 'lost';
      screens.lost(missing.map(p => p.i));
    } else if (game.state === 'lost' && people.every(p => p.present && now - p.seenSince > 600)) {
      startCountdown();
    }
  }

  // Freeze the runners while paused (or waiting for a player to come back into view).
  if (game.state !== 'paused' && game.state !== 'lost') for (const r of runners) updateRunner(r, dt);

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
    if (PLAYER_COUNT === 1) game.score = Math.floor(game.d) + runners[0].coins * 10;
  }

  if (game.state === 'crashed') {
    game.crashT += dt;
    if (game.crashT > (PLAYER_COUNT === 2 ? 1.6 : 1.2)) gameOver();
  }
}
