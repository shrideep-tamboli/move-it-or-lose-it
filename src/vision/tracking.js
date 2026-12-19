// Step 3 of body tracking: turn raw landmarks into a steady "where is this person" signal,
// and work out which detected person is which player.
import { PLAYER_COUNT } from '../config.js';
import { LM } from './poseModel.js';
import { signature, similarity, blendSignature } from './appearance.js';

export const camInfo = { aspect: 4 / 3 };   // webcam width / height, set when the camera starts

// One entry per player. Filled in by tracking, calibration and gestures.
const everyone = Array.from({ length: PLAYER_COUNT }, (_, i) => ({
  i,
  present: false, lastSeen: 0, seenSince: 0,
  lm: null,            // latest landmarks for this person
  s: null,             // smoothed shoulder point { x, y, w }
  base: null,          // calibrated standing position (set by calibration.js)
  calib: [], stable: false, candidate: null,
  lane: 1, dx: 0, rise: 0,
  raw: null, rawPrev: null,     // latest raw readings, used to tell people apart
  sig: null,                    // clothing-colour signature of the locked person (appearance.js)
  prev: null, vx: 0, vRise: 0,   // last smoothed reading + body speed (shoulder-widths per second)
  jumpArmed: true, duck: false, ignoreDuckUntil: 0, ignoreJumpUntil: 0, jumpFlashUntil: 0,
  handsSince: 0,
  pauseSince: 0, pauseArmed: true,
}));

// The people the camera is looking for. Normally one per player; when a person races the bot (2-player
// page) it is only the first one, and everything that loops over `people` just sees that one person.
export const people = everyone.slice();
export function setHumans(n) {
  people.length = 0;
  people.push(...everyone.slice(0, n));
}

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

// Match detections to players, ignoring everyone else in the picture.
//
// The camera may see several people (friends watching, someone walking past). Each player is locked
// onto one person:
//   • Before calibration, a player takes the person nearest the camera (biggest shoulders), preferring
//     the middle of the picture (1 player) or their own side (2 players).
//   • Once seen, a player only follows a detection that is close to where they just were AND about the
//     same size, so a person behind them or walking past is never picked up.
//   • After losing sight of their person for a moment, they only accept someone of the same size near
//     the spot where they calibrated.
//   • Once locked (by calibrating, or by clicking them in the camera preview) the player's clothing
//     colours are remembered (appearance.js), and a detection that looks different is never taken,
//     even if it is in exactly the right place — e.g. someone walking past right behind the player.
// Distances are in shoulder widths, so the rules work at any distance from the camera.
const FOLLOW = 1.0;        // max one-frame move while being tracked
const RETURN = 1.6;        // max distance from the calibrated spot when coming back (covers all three lanes)
const SIZE = [0.78, 1.3];  // allowed shoulder-width ratio to the locked person
const GAP = 500;           // ms without a match before "coming back" rules apply
const MIN_LOOK = 0.5;      // minimum clothing-colour similarity to the locked person
export const others = [];      // detections not assigned to any player (drawn faintly in the preview)
export const detections = [];  // every detection in the latest frame (for click-to-lock)
export const pick = { next: 0 }; // 2 players: which player the next click in the preview locks (0 = P1)

function matchCost(p, d, now) {
  const recent = p.raw && p.present && now - p.lastSeen < GAP;
  // While tracking: where this person should be now (last reading + last frame's motion), not the
  // smoothed point, which lags behind and could sit on top of someone they are walking past.
  const ref = recent ? predict(p) : p.base || (p.raw && now - p.lastSeen < GAP ? p.raw : null);
  if (!ref) return null;                                   // no identity yet: free to pick anyone
  const scale = Math.max(0.05, ref.w);
  const size = d.raw.w / scale;
  if (size < SIZE[0] || size > SIZE[1]) return Infinity;
  const dx = (d.raw.x - ref.x) / scale, dy = (d.raw.y - ref.y) / scale, ds = (size - 1) * 3;
  const limit = recent ? FOLLOW : RETURN;
  const c = dx * dx + dy * dy;
  if (c > limit * limit) return Infinity;
  const look = lookOf(p, d);
  if (look < MIN_LOOK) return Infinity;
  return c + ds * ds + (1 - look) * 3;
}
// How much a detection looks like the player's locked appearance (1 if there is nothing to compare).
function lookOf(p, d) {
  if (!p.sig) return 1;
  if (d.sig === undefined) d.sig = signature(d.lm);
  return (d.look ||= {})[p.i] ??= similarity(p.sig, d.sig);
}

// Lock player i on to a detection (from a click in the camera preview). They then recalibrate.
export function lockOnto(d, i, now = performance.now()) {
  const p = people[i];
  for (const q of people) if (q !== p && q.raw && d.raw && Math.abs(q.raw.x - d.raw.x) < 0.3 * d.raw.w) { q.raw = q.rawPrev = q.sig = null; q.present = false; }
  p.sig = d.sig ?? signature(d.lm);
  p.raw = { ...d.raw }; p.rawPrev = null; p.s = { ...d.raw };
  p.present = true; p.lastSeen = now; p.base = null;
}

// Remember what the player looks like (called when calibration locks them in).
export function rememberLook(p) {
  if (!p.lm) return;
  const sig = signature(p.lm);
  if (sig) p.sig = sig;
}
const predict = (p) => p.rawPrev
  ? { x: 2 * p.raw.x - p.rawPrev.x, y: 2 * p.raw.y - p.rawPrev.y, w: p.raw.w }
  : p.raw;

export function assignPeople(landmarkLists, now = performance.now()) {
  const dets = landmarkLists.map(lm => ({ lm, raw: shoulderSummary(lm) }));
  const out = people.map(() => null);
  const costs = people.map(p => dets.map(d => matchCost(p, d, now)));
  const known = people.filter(p => costs[p.i].some(c => c !== null)).map(p => p.i);

  // Players with an identity: the assignment with the smallest total movement (brute force, tiny sizes).
  const MISS = RETURN * RETURN + 1;
  let best = { cost: Infinity, pick: [] };
  const search = (k, used, pick, total) => {
    if (total >= best.cost) return;
    if (k === known.length) { best = { cost: total, pick: pick.slice() }; return; }
    const i = known[k];
    search(k + 1, used, [...pick, -1], total + MISS);
    dets.forEach((d, j) => {
      const c = costs[i][j];
      if (used.has(j) || !(c < Infinity)) return;
      used.add(j); search(k + 1, used, [...pick, j], total + c); used.delete(j);
    });
  };
  search(0, new Set(), [], 0);
  best.pick.forEach((j, k) => { if (j >= 0) out[known[k]] = dets[j]; });

  // Players without an identity yet take the nearest remaining people.
  const free = people.filter(p => !known.includes(p.i)).map(p => p.i);
  const left = dets.filter(d => !out.includes(d) && free.every(i => lookOf(people[i], d) >= MIN_LOOK)).sort((a, b) => b.raw.w - a.raw.w);
  if (free.length && left.length) {
    const centre = camInfo.aspect / 2;
    if (people.length === 1) {
      // nearest the camera, with a nudge towards the middle of the picture
      const score = (d) => d.raw.w - 0.25 * Math.abs(d.raw.x - centre) * d.raw.w;
      out[0] = left.slice().sort((a, b) => score(b) - score(a))[0];
    } else {
      // the closest one or two people; a duplicate detection of the same person is skipped
      const pool = [];
      for (const d of left) if (pool.length < free.length && !pool.some(q => Math.abs(q.raw.x - d.raw.x) < 0.6 * Math.max(q.raw.w, d.raw.w))) pool.push(d);
      pool.sort((a, b) => a.raw.x - b.raw.x);
      if (free.length === 2 && pool.length === 2) { out[0] = pool[0]; out[1] = pool[1]; }
      else for (const d of pool) {
        const i = free.length === 1 ? free[0] : d.raw.x < centre ? 0 : 1;
        if (!out[i]) out[i] = d;
      }
    }
  }
  others.length = 0;
  for (const d of dets) if (!out.includes(d)) others.push(d);
  detections.length = 0;
  detections.push(...dets);
  return out;
}

// Update presence + smoothing. Smoothing (an "exponential moving average") hides the model's jitter:
// each frame we move only part of the way towards the new reading.
export function updatePeople(assigned, now) {
  for (const p of people) {
    const d = assigned[p.i];
    if (!d) { p.present = false; p.lm = null; p.prev = null; p.rawPrev = null; continue; }
    const was = p.present;
    if (!was) p.seenSince = now;
    p.present = true;
    p.lastSeen = now;
    p.lm = d.lm;
    p.rawPrev = was && p.raw ? p.raw : null;   // last two raw readings, for matching (see predict)
    p.raw = { ...d.raw };
    if (p.sig && d.sig && d.look?.[p.i] > 0.72) blendSignature(p.sig, d.sig);   // follow slow lighting changes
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
