// The game flow: starting a run, the countdown, moving the world, detecting crashes and ending the game.
import { START_SPEED, MAX_SPEED, ACCEL, PLAYER_COUNT, BOARD_STASH, NAMES } from '../config.js';
import { game } from './state.js';
import { runners, resetRunner, updateRunner, jump, useBoard } from './runner.js';
import { course, resetCourse, spawn, cleanup, moveTrains, dailyRating, dailySpeed } from './course.js';
import { seedCourse } from './rng.js';
import { PLAYER_D, ROOF_Y } from '../config.js';
import { displayName, checkName, awardBadges, calories } from '../progress.js';
import { boardId, submitScore, todayUTC } from '../leaderboard.js';
import { hitObstacle, absorbHit, collectCoins, collectPowers } from './collisions.js';
import { fx } from '../world/effects.js';
import { scrollWorld } from '../world/environment.js';
import { people, setHumans } from '../vision/tracking.js';
import { updateBot, resetBot } from './bot.js';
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
  botWins: Object.assign({ p1: 0, p2: 0 }, store.get('bodyrush.botWins', {})),   // p1 = you, p2 = the bot
};

// 'endless' or 'daily' (1 player only): the daily challenge is the same seeded course for everyone today.
game.runMode = store.get('mioli.runMode', 'endless');
export function setRunMode(mode) { game.runMode = mode; store.set('mioli.runMode', mode); }
// 2-player page only: race a computer-controlled P2 (on) or another person (off).
export function setBotMode(on) {
  game.bot = on && PLAYER_COUNT === 2;
  setHumans(game.bot ? 1 : PLAYER_COUNT);
  document.body.classList.toggle('bot', game.bot);
  for (const el of document.querySelectorAll('.phud.p2 .badge')) el.textContent = game.bot ? 'BOT' : 'P2';
}
const isBot = (r) => game.bot && r.i === 1;

export function resetRun() {
  resetDirector();
  game.daily = PLAYER_COUNT === 1 && game.runMode === 'daily' ? todayUTC() : null;
  seedCourse(game.daily ? 'move-it-or-lose-it/' + game.daily : null);
  game.runTime = 0;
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
    const p = people[r.i];     // undefined for the bot
    resetRunner(r, game.mode === 'camera' && p?.base ? p.lane : 1);
    if (isBot(r)) resetBot(r);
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
  const who = PLAYER_COUNT === 2 ? (game.bot ? '' : NAMES[r.i] + ' · ') : '';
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
  sfx.bump();
  sfx.crash();
  if (PLAYER_COUNT === 2) {
    if (crashedRunners.length === 1) {
      const loser = crashedRunners[0].i, winner = loser === 0 ? 1 : 0;
      bigText('CRASH', '#ff5b61', [loser]);
      bigText('WIN!', '#38d97a', [winner]);
      setTimeout(game.bot && loser === 0 ? sfx.lose : sfx.win, 350);   // against the bot, losing gets its own sound
    } else {
      bigText('CRASH', '#ff5b61');
    }
  }
}

function gameOver() {
  game.state = 'over';
  const camera = game.mode === 'camera';
  const runs = runners.map(r => ({
    name: displayName(r.i), distance: Math.floor(game.d), coins: r.coins, bestCombo: r.bestCombo, saves: r.saves,
    roofDistance: Math.floor(r.roofDistance), daily: game.daily, camera, seconds: Math.max(1, Math.round(game.runTime)),
    ...r.stats, calories: camera ? calories(r.stats, game.runTime) : null,
  }));
  if (PLAYER_COUNT === 1) {
    const isBest = game.score > records.best;
    if (isBest) { records.best = game.score; store.set('bodyrush.best', records.best); }
    const run = { ...runs[0], score: game.score };
    const named = checkName(run.name).name;
    const board = boardId({ daily: !!game.daily, camera, date: game.daily || undefined });
    run.badges = named ? awardBadges(named, run) : [];
    screens.soloGameOver({ score: game.score, coins: runners[0].coins, best: records.best, isBest, camera, tip: game.coachTip, summary: game.crashSummary, run, board });
    // Post the score; the results card fills in the leaderboard when the answer arrives.
    if (named) submitScore({ board, name: named, score: run.score, distance: run.distance, coins: run.coins, seconds: run.seconds, combo: run.bestCombo })
      .then(res => {
        const extra = res.rank != null ? awardBadges(named, { ...run, rank: res.rank }) : [];
        if (game.state === 'over') screens.showBoardResult(res, named, extra);
      });
    return;
  }
  runs.forEach((run, i) => { const named = checkName(run.name).name; run.badges = named ? awardBadges(named, run) : []; });
  game.duoRuns = runs;
  const winner = game.losers.length === 2 ? -1 : (game.losers[0] === 0 ? 1 : 0);
  // Rated race for the 2-player leaderboard (Elo): needs two different, valid names.
  const duoNames = runs.map(r => checkName(r.name).name);
  game.duoBoard = boardId({ duo: true, camera });
  game.duoResult = null;
  if (!game.bot && duoNames.every(Boolean) && duoNames[0].toLowerCase() !== duoNames[1].toLowerCase()) {
    submitScore({ board: game.duoBoard, players: duoNames, winner, distance: Math.floor(game.d), seconds: Math.max(1, Math.round(game.runTime)) })
      .then(res => {
        game.duoResult = res;
        res.players?.forEach((p, i) => { const extra = awardBadges(duoNames[i], { ...runs[i], rank: p.rank }); runs[i].badges.push(...extra); });
        if (game.state === 'over') screens.showDuoBoardResult(res);
      });
  } else {
    game.duoResult = { error: 'Give both players different names on the menu to rate your races' };
  }
  if (winner >= 0) { const tally = game.bot ? records.botWins : records.wins; tally[winner ? 'p2' : 'p1']++; store.set(game.bot ? 'bodyrush.botWins' : 'bodyrush.duoWins', tally); }
  showDuoResult();
}

export function showDuoResult() {
  screens.duoGameOver({
    losers: game.losers,
    coins: runners.map(r => r.coins),
    wins: game.bot ? records.botWins : records.wins,
    distance: Math.floor(game.d),
    camera: game.mode === 'camera',
    runs: game.duoRuns,
    board: game.duoBoard,
  });
  if (game.duoResult) screens.showDuoBoardResult(game.duoResult);
}

export function resetWins() {
  const tally = game.bot ? records.botWins : records.wins;
  tally.p1 = tally.p2 = 0;
  store.set(game.bot ? 'bodyrush.botWins' : 'bodyrush.duoWins', tally);
  if (game.state === 'over') showDuoResult();
}

// ---- dodge combo ----
// A dodge: an obstacle that was in your lane within ~1.3 s of reaching you, which you got past without
// crashing (jumped it, ducked it, stepped out of its lane, or ran over it on the roofs). Every 5 dodges
// in a row add ×1 to the distance score, up to ×5. A hit taken by a hoverboard ends the streak.
export const comboMultiplier = (r) => Math.min(5, 1 + Math.floor(r.combo / 5));
function trackDodges() {
  for (const o of course.obstacles) {
    if (o.type === 'ramp') continue;
    const ahead = o.s - game.d;
    for (const r of runners) {
      if (r.crashed) continue;
      if (ahead > 0 && ahead < game.speed * 1.3 && r.lane === o.lane) (o.threat ||= [])[r.i] = true;
      if (o.threat?.[r.i] && !o.dodged?.[r.i] && o.s + o.len < game.d - PLAYER_D) {
        (o.dodged ||= [])[r.i] = true;
        const before = comboMultiplier(r);
        r.combo++; r.bestCombo = Math.max(r.bestCombo, r.combo);
        if (comboMultiplier(r) > before) toast(`${PLAYER_COUNT === 2 ? displayName(r.i) + ' · ' : ''}Combo ×${comboMultiplier(r)}!`, 1200);
      }
    }
  }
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
    if (isBot(r)) updateBot(r, now);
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
    game.runTime += dt;
    if (game.daily) {
      // Daily challenge: the same difficulty curve for everyone, set by distance alone.
      game.ai.rating = dailyRating(game.d);
      game.speed = dailySpeed(game.d);
    } else {
      updateDirector(runners, course.obstacles, now);
      // Ease difficulty up after sustained clean play and soften it after repeated hits.
      game.ai.rating += (director.skill - game.ai.rating) * Math.min(1, dt * 0.5);
      const tier = game.ai.rating > 0.72 ? 2 : game.ai.rating > 0.42 ? 1 : 0;
      const targetSpeed = [START_SPEED + 1.5, START_SPEED + 5, MAX_SPEED][tier];
      game.speed = Math.min(targetSpeed, game.speed + (ACCEL + tier * 0.018) * dt);
    }
    const tier = game.ai.rating > 0.72 ? 2 : game.ai.rating > 0.42 ? 1 : 0;
    game.ai.label = ['BEGINNER', 'INTERMEDIATE', 'EXPERT'][tier];
    game.ai.predictedLane = runners[0]?.wantLane ?? 1;
    const dz = game.speed * dt;
    game.prevD = game.d;
    game.d += dz;
    game.dz = dz;
    if (runners[0].power.star > 0) game.bonus += dz;   // the star doubles distance points too (1 player)
    game.bonus += dz * (comboMultiplier(runners[0]) - 1);   // the dodge combo multiplies distance points
    for (const r of runners) if (!r.crashed && r.ground >= ROOF_Y - 0.1) r.roofDistance += dz;
    for (const r of runners) {                          // earn a hoverboard every few hundred metres
      if (r.crashed || game.d < r.nextBoardAt) continue;
      r.nextBoardAt += BOARD_STASH.every;
      if (r.boards < BOARD_STASH.max) {
        r.boards++;
        if (!isBot(r)) toast(`${PLAYER_COUNT === 2 ? NAMES[r.i] + ' · ' : ''}+1 hoverboard · raise a hand to ride it`);
      }
    }
    scrollWorld(dz, dt);
    moveTrains(dt);
    spawn();
    const crashed = runners.filter(r => {
      const o = hitObstacle(r);
      r.lastObstacle = o;
      return o && !absorbHit(r, o);              // a hoverboard takes the hit instead
    });
    if (crashed.length) crash(crashed);
    else { runners.forEach(r => { collectCoins(r); collectPowers(r); }); trackDodges(); }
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
