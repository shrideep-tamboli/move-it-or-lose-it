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
  prev: null, vx: 0, vRise: 0,   // last smoothed reading + body speed (shoulder-widths per second)
  jumpArmed: true, duck: false, ignoreDuckUntil: 0, ignoreJumpUntil: 0, jumpFlashUntil: 0,
  handsSince: 0,
  pauseSince: 0, pauseArmed: true,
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

// Match detections to players. 1 player: take the person found. In 2-player mode,
// use position continuity so crossing players keep their original controls.
export function assignPeople(landmarkLists) {
  const dets = landmarkLists.map(lm => ({ lm, raw: shoulderSummary(lm) }));
  const out = people.map(() => null);
  if (PLAYER_COUNT === 1) { out[0] = dets[0] || null; return out; }

  // Continuity assignment prevents the P1/P2 controls changing when players cross.
  // Distances are measured in shoulder widths so the jump guard scales with camera distance.
  const ref = (i) => people[i].s || people[i].base;
  const cost = (d, target) => {
    const scale = Math.max(0.08, target.w || d.raw.w || 0.08);
    const dx = (d.raw.x - target.x) / scale, dy = (d.raw.y - target.y) / scale;
    return dx * dx + dy * dy;
  };
  const MAX_IDENTITY_JUMP = 1.8; // shoulder widths; larger one-frame jumps are treated as tracking noise
  const acceptable = (d, i) => !ref(i) || cost(d, ref(i)) <= MAX_IDENTITY_JUMP ** 2;

  if (dets.length >= 2) {
    // If both identities are known, choose the pairing with the smallest total motion.
    // On first calibration, seed identities by screen position as before.
    if (ref(0) && ref(1)) {
      const direct = cost(dets[0], ref(0)) + cost(dets[1], ref(1));
      const crossed = cost(dets[1], ref(0)) + cost(dets[0], ref(1));
      const pair = crossed < direct ? [dets[1], dets[0]] : [dets[0], dets[1]];
      for (let i = 0; i < 2; i++) if (acceptable(pair[i], i)) out[i] = pair[i];
    } else if (ref(0) || ref(1)) {
      const known = ref(0) ? 0 : 1, unknown = 1 - known;
      const near = cost(dets[0], ref(known)) <= cost(dets[1], ref(known)) ? dets[0] : dets[1];
      const far = near === dets[0] ? dets[1] : dets[0];
      if (acceptable(near, known)) out[known] = near;
      out[unknown] = far;
    } else {
      dets.sort((a, b) => a.raw.x - b.raw.x);
      // two detections that are basically the same spot = the same person detected twice
      if (dets[1].raw.x - dets[0].raw.x > 0.6 * Math.max(dets[0].raw.w, dets[1].raw.w)) {
        out[0] = dets[0]; out[1] = dets[1];
      } else {
        out[dets[0].raw.x < camInfo.aspect / 2 ? 0 : 1] = dets[0];
      }
    }
  } else if (dets.length === 1) {
    const d = dets[0], r0 = ref(0), r1 = ref(1);
    let idx;
    if (r0 && r1) idx = cost(d, r0) <= cost(d, r1) ? 0 : 1;
    else if (r0) idx = 0;
    else if (r1) idx = 1;
    else idx = d.raw.x < camInfo.aspect / 2 ? 0 : 1;
    if (acceptable(d, idx)) out[idx] = d;
  }
  return out;
}

// Update presence + smoothing. Smoothing (an "exponential moving average") hides the model's jitter:
// each frame we move only part of the way towards the new reading.
export function updatePeople(assigned, now) {
  for (const p of people) {
    const d = assigned[p.i];
    if (!d) { p.present = false; p.lm = null; p.prev = null; continue; }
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

    // Body speed from the smoothed position, used by gestures.js to react while a move is
    // still under way. Measured from the smoothed point so camera jitter can't fake a move.
    const w = Math.max(0.05, p.s.w), prev = p.prev;
    if (prev && now > prev.t) {
      const dt = (now - prev.t) / 1000, k = Math.min(1, dt * 15);
      p.vx += ((p.s.x - prev.x) / w / dt - p.vx) * k;
      p.vRise += ((prev.y - p.s.y) / w / dt - p.vRise) * k;
    } else { p.vx = 0; p.vRise = 0; }
    p.prev = { x: p.s.x, y: p.s.y, t: now };
  }
}
