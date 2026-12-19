// The game flow: starting a run, the countdown, moving the world, detecting crashes and ending the game.
import { START_SPEED, MAX_SPEED, ACCEL, PLAYER_COUNT, BOARD_STASH, NAMES } from '../config.js';
import { game } from './state.js';
import { runners, resetRunner, updateRunner, jump, useBoard } from './runner.js';
import { course, resetCourse, spawn, cleanup, moveTrains } from './course.js';
import { hitObstacle, absorbHit, collectCoins, collectPowers } from './collisions.js';
import { fx } from '../world/effects.js';
import { scrollWorld } from '../world/environment.js';
import { people } from '../vision/tracking.js';
import { sfx, unlockAudio } from '../audio.js';
import { loadClips } from '../voices.js';
import { bigText, hideCard } from '../ui/dom.js';
import * as screens from '../ui/screens.js';
import { store } from '../utils.js';
import { director, resetDirector, updateDirector, crashedObstacle, crashSummary } from './director.js';
import { toast } from '../ui/dom.js';

// Saved between games (in this browser only).
export const records = {
  best: store.get('bodyrush.best', 0),
  wins: Object.assign({ p1: 0, p2: 0 }, store.get('bodyrush.duoWins', {})),
};

export function resetRun() {
  resetDirector();
  resetCourse();
  game.d = 0;
  game.prevD = 0;
  game.speed = START_SPEED;
  game.losers = [];
  game.score = 0;
  game.bonus = 0;
  game.coachTip = '';
  game.crashSummary = null;
  game.ai.clean = 0; game.ai.hits = 0; game.ai.rating = 0.35; game.ai.label = 'BEGINNER';
  for (const r of runners) {
    // With the camera, start each runner in the lane its player is standing in.
    const p = people[r.i];
    resetRunner(r, game.mode === 'camera' && p.base ? p.lane : 1);
  }
  spawn();
}

export function startRun() {
  unlockAudio();
  loadClips();          // recorded character voices (assets/voices), loaded once
  resetRun();
  startCountdown();
}

export function startCountdown() {
  hideCard();
  game.state = 'countdown';
  game.countdown = 3;
  game.lastCount = 4;
}

// Hoverboard request from a gesture or key, with a short note when it can't happen.
export function rideBoard(r) {
  const why = useBoard(r);
  const who = PLAYER_COUNT === 2 ? NAMES[r.i] + ' · ' : '';
  if (!why) toast(`${who}Hoverboard! It takes one hit`);
  else if (why === 'none left') toast(`${who}No hoverboards left · one more every ${BOARD_STASH.every} m`);
  return !why;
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
  game.ai.hits += crashedRunners.length;
  game.ai.rating = Math.max(0, game.ai.rating - 0.18 * crashedRunners.length);
  for (const r of crashedRunners) {
    game.crashSummary = crashSummary(r, r.lastObstacle);
    game.coachTip = crashedObstacle(r.lastObstacle?.type);
    toast(game.coachTip);
    r.crashed = true; r.vy = 5; r.rollT = 0; r.shake = 0.6; r.jetT = 0;
    fx.crash(r.ox + r.x, r.y + 1, -0.4);
  }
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
    screens.soloGameOver({ score: game.score, coins: runners[0].coins, best: records.best, isBest, camera, tip: game.coachTip, summary: game.crashSummary });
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
    const missing = people.filter(p => now - p.lastSeen > 1800);
    if ((game.state === 'playing' || game.state === 'countdown') && missing.length) {
      game.state = 'lost';
      screens.lost(missing.map(p => p.i));
    } else if (game.state === 'lost' && people.every(p => p.present && now - p.lastSeen < 350 && now - p.seenSince > 600)) {
      startCountdown();
    }
  }

  // Freeze the runners while paused (or waiting for a player to come back into view).
  if (game.state !== 'paused' && game.state !== 'lost') for (const r of runners) {
    r.prevX = r.x;
    updateRunner(r, dt);
  }

  if (game.state === 'countdown') {
    game.countdown -= dt;
    const n = Math.ceil(game.countdown);
    if (n !== game.lastCount && n > 0) { game.lastCount = n; bigText(String(n)); }
    if (game.countdown <= 0) { game.state = 'playing'; bigText('GO!', '#ffc531'); sfx.go(); }
  }

  game.dz = 0;
  if (game.state === 'playing') {
    updateDirector(runners, course.obstacles, now);
    // Ease difficulty up after sustained clean play and soften it after repeated hits.
    game.ai.rating += (director.skill - game.ai.rating) * Math.min(1, dt * 0.5);
    const tier = game.ai.rating > 0.72 ? 2 : game.ai.rating > 0.42 ? 1 : 0;
    const targetSpeed = [START_SPEED + 1.5, START_SPEED + 5, MAX_SPEED][tier];
    game.speed = Math.min(targetSpeed, game.speed + (ACCEL + tier * 0.018) * dt);
    game.ai.label = ['BEGINNER', 'INTERMEDIATE', 'EXPERT'][tier];
    game.ai.predictedLane = runners[0]?.wantLane ?? 1;
    const dz = game.speed * dt;
    game.prevD = game.d;
    game.d += dz;
    game.dz = dz;
    if (runners[0].power.star > 0) game.bonus += dz;   // the star doubles distance points too (1 player)
    for (const r of runners) {                          // earn a hoverboard every few hundred metres
      if (r.crashed || game.d < r.nextBoardAt) continue;
      r.nextBoardAt += BOARD_STASH.every;
      if (r.boards < BOARD_STASH.max) {
        r.boards++;
        toast(`${PLAYER_COUNT === 2 ? NAMES[r.i] + ' · ' : ''}+1 hoverboard · raise a hand to ride it`);
      }
    }
    scrollWorld(dz, dt);
    moveTrains(dt);
    spawn();
    const crashed = runners.filter(r => {
      const o = hitObstacle(r);
      r.lastObstacle = o;
      return o && !absorbHit(r, o);              // a hoverboard shield takes the hit instead
    });
    if (crashed.length) crash(crashed);
    else runners.forEach(r => { collectCoins(r); collectPowers(r); });
    cleanup();
    if (PLAYER_COUNT === 1) game.score = Math.floor(game.d + game.bonus) + runners[0].coins * 10;
  } else {
    scrollWorld(0, dt);
  }

  if (game.state === 'crashed') {
    game.crashT += dt;
    if (game.crashT > (PLAYER_COUNT === 2 ? 1.6 : 1.2)) gameOver();
  }
}
