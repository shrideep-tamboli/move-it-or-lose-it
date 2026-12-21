// A runner = one player's character: lane, jump/roll physics, ramps/roofs, power-ups, and the actions that control it.
// Both the keyboard and the body-tracking code call the same input functions below.
import { LANE_X, JUMP_V, GRAVITY, TRACK_OFFSETS, ROOF_Y, POWERUPS, JET_Y, SUPER_JUMP, BOARD_STASH, chosenCharacters } from '../config.js';
import { game, controlsActive } from './state.js';
import { trainBeside, groundAt } from './course.js';
import { cameras } from '../world/scene.js';
import { buildRunnerModel, setCharacter } from '../world/runnerModel.js';
import { fx } from '../world/effects.js';
import { sfx } from '../audio.js';
import { say, laneWhoosh } from '../voices.js';
import { clamp } from '../utils.js';

const noPowers = () => Object.fromEntries(Object.keys(POWERUPS).map(k => [k, 0]));

export const runners = TRACK_OFFSETS.map((ox, i) => ({
  i, ox,
  cam: cameras[i],
  model: null,      // built once the 3D models have loaded (initRunnerModels)
  lane: 1,          // lane the runner is in (0 left, 1 middle, 2 right)
  wantLane: 1,      // lane the player asked for (we move one lane at a time towards it)
  x: 0, y: 0, vy: 0,
  ground: 0,        // height of the surface under the runner (0 = track, ROOF_Y = train roof, in between = ramp)
  rollT: 0,         // seconds of roll left (keyboard roll / minimum pose roll)
  poseDuck: false,  // true while the player is physically ducking
  jumpBuffer: 0,    // a jump request is remembered briefly, so pressing slightly early still works
  phase: 0, spin: 0, fall: 0, shake: 0, flip: false, flipT: 0, landT: 0, dustT: 0,
  power: noPowers(),// seconds left on each power-up
  jetT: 0,          // seconds of jetpack flight left
  invuln: 0,        // seconds of "can't crash" after the hoverboard breaks or the jetpack ends
  smashT: 0,        // seconds left of the hoverboard's break-up animation
  crashed: false,
  coins: 0,
  boards: 0,        // hoverboards carried, ridden on demand (useBoard)
  combo: 0,         // obstacles dodged in a row (see trackDodges in game.js)
  bestCombo: 0,
  stats: { jumps: 0, ducks: 0, steps: 0 },   // moves made this run (workout summary)
  roofDistance: 0,  // metres run on train roofs this run
  saves: 0,         // hits a hoverboard took this run
  nextBoardAt: 0,   // distance at which the next hoverboard is earned
}));

export function initRunnerModels() {
  for (const r of runners) r.model = buildRunnerModel(chosenCharacters[r.i]);
}
export function changeCharacter(i, name) {
  chosenCharacters[i] = name;
  if (runners[i]?.model) setCharacter(runners[i].model, name);
}

export const isDucking = (r) => r.rollT > 0 || r.poseDuck;
const onGround = (r) => r.y <= r.ground + 0.0001;

// ---- actions ----
export function moveLane(r, delta) { r.wantLane = clamp(r.wantLane + delta, 0, 2); }
export function setLane(r, lane) { r.wantLane = lane; }
export function jump(r) { if (controlsActive()) r.jumpBuffer = 0.18; }
export function roll(r) {                 // keyboard roll: fixed length, also fast-falls if in the air
  if (!controlsActive()) return;
  if (r.y > r.ground + 0.05 && r.jetT <= 0) r.vy = Math.min(r.vy, -16);
  r.rollT = 0.7;
  r.jumpBuffer = 0;
  sfx.roll();
  say('huh', chosenCharacters[r.i], r.i);
  if (game.state === 'playing') r.stats.ducks++;
}
export function startDuck(r) {            // body-tracking duck: rolls while you stay down (min 0.35 s)
  if (!controlsActive()) return;
  r.rollT = Math.max(r.rollT, 0.35);
  sfx.roll();
  say('huh', chosenCharacters[r.i], r.i);
  if (game.state === 'playing') r.stats.ducks++;
}

export function resetRunner(r, lane = 1) {
  Object.assign(r, {
    lane, wantLane: lane, x: LANE_X[lane], y: 0, vy: 0, ground: 0, rollT: 0, jumpBuffer: 0,
    spin: 0, fall: 0, shake: 0, flip: false, flipT: 0, landT: 0, crashed: false, coins: 0,
    power: noPowers(), jetT: 0, invuln: 0, smashT: 0,
    boards: BOARD_STASH.start, nextBoardAt: BOARD_STASH.every,
    combo: 0, bestCombo: 0, stats: { jumps: 0, ducks: 0, steps: 0 }, roofDistance: 0, saves: 0,
  });
}

// Ride a hoverboard from the stash: it carries you and takes one hit. Returns why it didn't, if it didn't.
export function useBoard(r) {
  if (game.state !== 'playing' || r.crashed) return 'not now';
  if (r.power.board > 0) return 'already riding';
  if (r.boards <= 0) return 'none left';
  r.boards--;
  givePower(r, 'board');
  sfx.power();
  fx.power(r.ox + r.x, r.y + 0.4, 0, 0x5fb8ff);
  return '';
}

export function givePower(r, kind) {
  r.power[kind] = POWERUPS[kind].time;
  if (kind === 'jetpack') { r.jetT = POWERUPS.jetpack.time; r.vy = 0; r.rollT = 0; }
}

// ---- physics, once per frame ----
export function updateRunner(r, dt) {
  const active = controlsActive();
  if (active) {
    // Change lane one step at a time — but not into the side of a train (unless you're up on the roofs).
    if (r.wantLane !== r.lane && Math.abs(r.x - LANE_X[r.lane]) < 0.9) {
      const next = r.lane + Math.sign(r.wantLane - r.lane);
      if (!trainBeside(next, r.y)) { laneWhoosh(next - r.lane, r.i); r.lane = next; if (game.state === 'playing') r.stats.steps++; }
    }
    if (r.jumpBuffer > 0) {
      r.jumpBuffer -= dt;
      if (onGround(r) && r.jetT <= 0) {
        const superJump = r.power.sneakers > 0;
        r.vy = JUMP_V * (superJump ? SUPER_JUMP : 1);
        r.flip = superJump;
        r.flipT = 0;
        r.rollT = 0; r.jumpBuffer = 0;
        sfx.jump();
        say(superJump ? 'hooo' : 'hoo', chosenCharacters[r.i], r.i);
        if (game.state === 'playing') r.stats.jumps++;
      }
    }
  }
  if (!r.crashed) r.x += (LANE_X[r.lane] - r.x) * (1 - Math.exp(-16 * dt));   // frame-rate independent eased lane glide

  // Power-up timers tick only while racing.
  if (game.state === 'playing') {
    for (const k in r.power) r.power[k] = Math.max(0, r.power[k] - dt);
    if (r.invuln > 0) r.invuln -= dt;
  }

  // The survivor of a 2-player race hops for joy.
  if ((game.state === 'crashed' || game.state === 'over') && !r.crashed && onGround(r)) r.vy = 6;

  const wasAir = r.y > r.ground + 0.05;
  if (wasAir) r.peak = Math.max(r.peak ?? r.y, r.y);   // highest point of this time in the air
  r.ground = groundAt(r.x, r.y);

  if (r.jetT > 0 && !r.crashed && game.state === 'playing') {
    // Jetpack: glide up to flying height, then come back down for the last moment.
    r.jetT -= dt;
    const target = r.jetT > 0.9 ? JET_Y : r.ground;
    r.y += (target - r.y) * Math.min(1, dt * (r.jetT > 0.9 ? 2.5 : 3.5));
    r.vy = 0;
    if (r.jetT <= 0) { r.jetT = 0; r.invuln = Math.max(r.invuln, 0.7); }
  } else {
    // Gravity: velocity changes position, gravity changes velocity.
    r.vy -= GRAVITY * dt;
    r.y += r.vy * dt;
  }
  if (r.y <= r.ground) {
    if (wasAir && r.vy < -4) {
      r.landT = 0.12; fx.land(r.ox + r.x, r.ground, 0.1);
      // a big drop (off a train roof, or down from a super jump) gets an "oof" and a thud
      if ((r.peak ?? r.y) - r.ground > 1.6 && !r.crashed) say('oof', chosenCharacters[r.i], r.i);
    }
    r.peak = r.ground;
    r.y = r.ground;
    r.vy = Math.max(0, r.vy);
  }
  if (r.rollT > 0) r.rollT -= dt;
}

// Called after the world has moved this frame, before collisions: a runner below the surface under its new
// position (running up a ramp) is lifted onto it. Without this, a slow frame at speed could carry the train's
// front past a runner still held at the ramp height of the frame before, just under the roof: a crash.
export function followSurface(r) {
  if (r.crashed) return;
  const g = groundAt(r.x, r.y);
  if (r.y < g) { r.y = g; r.vy = Math.max(0, r.vy); }
}


