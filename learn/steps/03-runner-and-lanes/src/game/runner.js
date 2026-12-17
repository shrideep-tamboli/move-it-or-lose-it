// A runner = one player's character. Step 3: switching lanes.
import { LANE_X, TRACK_OFFSETS, MODEL_COLORS } from '../config.js';
import { cameras } from '../world/scene.js';
import { buildRunnerModel } from '../world/runnerModel.js';
import { clamp } from '../utils.js';

export const runners = TRACK_OFFSETS.map((ox, i) => ({
  i, ox,
  cam: cameras[i],
  model: buildRunnerModel(MODEL_COLORS[i]),
  lane: 1,          // lane the runner is in (0 left, 1 middle, 2 right)
  wantLane: 1,      // lane the player asked for (we move one lane at a time towards it)
  x: 0, y: 0,       // x = sideways position; y = height (used for jumping in step 4)
  phase: 0, spin: 0, fall: 0, shake: 0,   // animation helpers
  crashed: false,
}));

export const isDucking = () => false;   // rolling arrives in step 4

// ---- actions ----
export function moveLane(r, delta) { r.wantLane = clamp(r.wantLane + delta, 0, 2); }

// ---- once per frame ----
export function updateRunner(r, dt) {
  // Change lane one step at a time.
  if (r.wantLane !== r.lane && Math.abs(r.x - LANE_X[r.lane]) < 0.9) {
    r.lane += Math.sign(r.wantLane - r.lane);
  }
  // Glide towards the lane: each frame, cover part of the remaining distance (smooth, not instant).
  r.x += (LANE_X[r.lane] - r.x) * Math.min(1, dt * 13);
}
