// A runner = one player's character. Step 5: lanes + jumping + rolling, and no switching into a train.
import { LANE_X, JUMP_V, GRAVITY, TRACK_OFFSETS, MODEL_COLORS } from '../config.js';
import { controlsActive } from './state.js';
import { trainBeside } from './course.js';
import { cameras } from '../world/scene.js';
import { buildRunnerModel } from '../world/runnerModel.js';
import { clamp } from '../utils.js';

export const runners = TRACK_OFFSETS.map((ox, i) => ({
  i, ox,
  cam: cameras[i],
  model: buildRunnerModel(MODEL_COLORS[i]),
  lane: 1, wantLane: 1,
  x: 0, y: 0, vy: 0,   // vy = vertical speed (up is positive)
  rollT: 0,            // seconds of roll left
  poseDuck: false,     // used later, when the camera controls ducking
  jumpBuffer: 0,       // a jump request is remembered briefly, so pressing slightly early still works
  phase: 0, spin: 0, fall: 0, shake: 0,
  crashed: false,
}));

export const isDucking = (r) => r.rollT > 0 || r.poseDuck;

// ---- actions ----
export function moveLane(r, delta) { r.wantLane = clamp(r.wantLane + delta, 0, 2); }
export function jump(r) { if (controlsActive()) r.jumpBuffer = 0.18; }
export function roll(r) {
  if (!controlsActive()) return;
  if (r.y > 0.05) r.vy = Math.min(r.vy, -16);   // rolling in the air = drop down fast
  r.rollT = 0.7;
  r.jumpBuffer = 0;
}

// ---- physics, once per frame ----
export function updateRunner(r, dt) {
  // Change lane one step at a time — but not into a train that's right beside you.
  if (r.wantLane !== r.lane && Math.abs(r.x - LANE_X[r.lane]) < 0.9) {
    const next = r.lane + Math.sign(r.wantLane - r.lane);
    if (!trainBeside(next)) r.lane = next;
  }
  r.x += (LANE_X[r.lane] - r.x) * Math.min(1, dt * 13);

  if (r.jumpBuffer > 0) {
    r.jumpBuffer -= dt;
    if (r.y <= 0.0001) { r.vy = JUMP_V; r.rollT = 0; r.jumpBuffer = 0; }   // only jump from the ground
  }

  // Gravity: velocity changes position, gravity changes velocity.
  r.vy -= GRAVITY * dt;
  r.y += r.vy * dt;
  if (r.y <= 0) { r.y = 0; r.vy = 0; }   // the ground
  if (r.rollT > 0) r.rollT -= dt;
}
