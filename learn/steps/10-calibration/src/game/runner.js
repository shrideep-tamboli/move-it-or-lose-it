// A runner = one player's character: lane, jump/roll physics and the actions that control it.
// Both the keyboard and the body-tracking code call the same input functions below.
import { LANE_X, JUMP_V, GRAVITY, TRACK_OFFSETS, MODEL_COLORS } from '../config.js';
import { game, controlsActive } from './state.js';
import { trainBeside } from './course.js';
import { cameras } from '../world/scene.js';
import { buildRunnerModel } from '../world/runnerModel.js';
import { sfx } from '../audio.js';
import { clamp } from '../utils.js';

export const runners = TRACK_OFFSETS.map((ox, i) => ({
  i, ox,
  cam: cameras[i],
  model: buildRunnerModel(MODEL_COLORS[i]),
  lane: 1,          // lane the runner is in (0 left, 1 middle, 2 right)
  wantLane: 1,      // lane the player asked for (we move one lane at a time towards it)
  x: 0, y: 0, vy: 0,
  rollT: 0,         // seconds of roll left (keyboard roll / minimum pose roll)
  poseDuck: false,  // true while the player is physically ducking
  jumpBuffer: 0,    // a jump request is remembered briefly, so pressing slightly early still works
  phase: 0, spin: 0, fall: 0, shake: 0,
  crashed: false,
  coins: 0,
}));

export const isDucking = (r) => r.rollT > 0 || r.poseDuck;

// ---- actions ----
export function moveLane(r, delta) { r.wantLane = clamp(r.wantLane + delta, 0, 2); }
export function setLane(r, lane) { r.wantLane = lane; }
export function jump(r) { if (controlsActive()) r.jumpBuffer = 0.18; }
export function roll(r) {                 // keyboard roll: fixed length, also fast-falls if in the air
  if (!controlsActive()) return;
  if (r.y > 0.05) r.vy = Math.min(r.vy, -16);
  r.rollT = 0.7;
  r.jumpBuffer = 0;
  sfx.roll();
}
export function startDuck(r) {            // body-tracking duck: rolls while you stay down (min 0.35 s)
  if (!controlsActive()) return;
  r.rollT = Math.max(r.rollT, 0.35);
  sfx.roll();
}

export function resetRunner(r, lane = 1) {
  Object.assign(r, {
    lane, wantLane: lane, x: LANE_X[lane], y: 0, vy: 0, rollT: 0, jumpBuffer: 0,
    spin: 0, fall: 0, shake: 0, crashed: false, coins: 0,
  });
}

// ---- physics, once per frame ----
export function updateRunner(r, dt) {
  if (controlsActive()) {
    // Change lane one step at a time — but not into a train that's right beside you.
    if (r.wantLane !== r.lane && Math.abs(r.x - LANE_X[r.lane]) < 0.9) {
      const next = r.lane + Math.sign(r.wantLane - r.lane);
      if (!trainBeside(next)) r.lane = next;
    }
    if (r.jumpBuffer > 0) {
      r.jumpBuffer -= dt;
      if (r.y <= 0.0001) { r.vy = JUMP_V; r.rollT = 0; r.jumpBuffer = 0; sfx.jump(); }
    }
  }
  if (!r.crashed) r.x += (LANE_X[r.lane] - r.x) * Math.min(1, dt * 13);   // glide towards the lane

  // The survivor of a 2-player race hops for joy.
  if ((game.state === 'crashed' || game.state === 'over') && !r.crashed && r.y <= 0) r.vy = 6;

  // Gravity: velocity changes position, gravity changes velocity.
  r.vy -= GRAVITY * dt;
  r.y += r.vy * dt;
  if (r.y <= 0) { r.y = 0; r.vy = 0; }
  if (r.rollT > 0) r.rollT -= dt;
}
