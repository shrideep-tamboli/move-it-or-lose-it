// Step 3 of body tracking: turn raw landmarks into a steady "where is this person" signal,
// and work out which detected person is which player.
import { PLAYER_COUNT } from '../config.js';
import { LM } from './poseModel.js';

export const camInfo = { aspect: 4 / 3 };   // webcam width / height, set when the camera starts

// One entry per player. Filled in by tracking, calibration and gestures.
export const people = Array.from({ length: PLAYER_COUNT }, (_, i) => ({
  i,
  present: false, lastSeen: 0, seenSince: 0,
  lm: null,            // latest landmarks for this person
  s: null,             // smoothed shoulder point { x, y, w }
  base: null,          // calibrated standing position (set by calibration.js)
  calib: [], stable: false, candidate: null,
  lane: 1, dx: 0, rise: 0,
  jumpArmed: true, duck: false, ignoreDuckUntil: 0, ignoreJumpUntil: 0, jumpFlashUntil: 0,
  handsSince: 0,
}));

// Summarise a person by their shoulders. Units are "image heights" so x and y are on the same scale,
// and x is mirrored so moving to *your* right moves the point right (like looking in a mirror).
//   x = middle of the shoulders (left/right position)
//   y = shoulder height (smaller = higher up)
//   w = shoulder width (bigger = closer to the camera) — used as a ruler for everything else
export function shoulderSummary(lm) {
  const a = camInfo.aspect, L = lm[LM.L_SHOULDER], R = lm[LM.R_SHOULDER];
  return {
    x: (2 - L.x - R.x) / 2 * a,
    y: (L.y + R.y) / 2,
    w: Math.hypot((L.x - R.x) * a, L.y - R.y),
  };
}

// Match detections to players. 1 player: take the person found.
// 2 players: the person on the left of the (mirrored) view is P1, on the right is P2.
// If only one of two people is visible, they're matched to whichever player was nearest.
export function assignPeople(landmarkLists) {
  const dets = landmarkLists.map(lm => ({ lm, raw: shoulderSummary(lm) }));
  const out = people.map(() => null);
  if (PLAYER_COUNT === 1) { out[0] = dets[0] || null; return out; }

  let candidates = dets;
  if (dets.length >= 2) {
    dets.sort((a, b) => a.raw.x - b.raw.x);
    const left = dets[0], right = dets[dets.length - 1];
    // two detections that are basically the same spot = the same person detected twice
    if (right.raw.x - left.raw.x > 0.6 * Math.max(left.raw.w, right.raw.w)) { out[0] = left; out[1] = right; return out; }
    candidates = [left];
  }
  if (candidates.length === 1) {
    const d = candidates[0];
    const ref = (p) => (p.s ? p.s.x : p.base ? p.base.x : null);
    const r0 = ref(people[0]), r1 = ref(people[1]);
    let idx;
    if (r0 != null && r1 != null) idx = Math.abs(d.raw.x - r0) <= Math.abs(d.raw.x - r1) ? 0 : 1;
    else idx = d.raw.x < camInfo.aspect / 2 ? 0 : 1;
    out[idx] = d;
  }
  return out;
}

// Update presence + smoothing. Smoothing (an "exponential moving average") hides the model's jitter:
// each frame we move only part of the way towards the new reading.
export function updatePeople(assigned, now) {
  for (const p of people) {
    const d = assigned[p.i];
    if (!d) { p.present = false; p.lm = null; continue; }
    if (!p.present) p.seenSince = now;
    p.present = true;
    p.lastSeen = now;
    p.lm = d.lm;
    if (!p.s) p.s = { ...d.raw };
    else {
      p.s.x += (d.raw.x - p.s.x) * 0.55;
      p.s.y += (d.raw.y - p.s.y) * 0.65;
      p.s.w += (d.raw.w - p.s.w) * 0.2;
    }
  }
}
