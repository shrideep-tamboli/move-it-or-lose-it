// The course: which obstacles, ramps, coins and power-ups appear where, generated just ahead of the runners.
// Positions are distances along the track (s). A thing at s is (s - game.d) units ahead of the runner.
// All runners share one course, so a 2-player race is fair — each track just shows its own copy.
import { game } from './state.js';
import { LANE_X, START_SPEED, MAX_SPEED, VIEW_AHEAD, TRACK_OFFSETS, PLAYER_D, ROOF_Y, RAMP_LEN, STEP_UP, POWERUPS, JET_Y } from '../config.js';
import { buildObstacleMesh, buildCoinMesh, buildPowerMesh, removeMesh, TRAIN_MODELS } from '../world/meshes.js';
import { clamp, pick } from '../utils.js';
import { sfx } from '../audio.js';
import { director, reactionWindow, safeRoute, passedObstacle } from './director.js';
import { crandom, crand, cpick, cshuffle } from './rng.js';

export const course = { obstacles: [], coins: [], powers: [], spawnS: 0, nextPowerS: 0, reserve: null, routes: [0, 1, 2] };

// Vertical extent of each obstacle type: you must be above y1 or below y0 to get past it.
const HEIGHTS = { hurdle: [0, 1.0], gate: [1.3, 2.75], train: [0, ROOF_Y], ramp: [0, 0] };

function addObstacle(type, lane, s, len = 0.3, extra = {}) {
  const [y0, y1] = HEIGHTS[type];
  const o = { type, lane, s, len, y0, y1, ...extra };
  o.meshes = TRACK_OFFSETS.map(() => buildObstacleMesh(o));   // one copy per player's track
  course.obstacles.push(o);
  return o;
}
function addTrain(lane, s, len, withRamp, vel = 0) {
  const model = len <= 13 ? cpick(TRAIN_MODELS.short) : cpick(TRAIN_MODELS.long);
  const t = addObstacle('train', lane, s, len, { model, vel, moving: vel > 0 });
  if (withRamp) t.ramp = addObstacle('ramp', lane, s - RAMP_LEN, RAMP_LEN);
  return t;
}
export function addCoin(lane, s, y) {
  course.coins.push({ lane, s, y, meshes: TRACK_OFFSETS.map(buildCoinMesh), taken: TRACK_OFFSETS.map(() => false), fly: TRACK_OFFSETS.map(() => 0) });
}
function addPower(kind, lane, s, y = 1.15) {
  course.powers.push({ kind, lane, s, y, meshes: TRACK_OFFSETS.map(() => buildPowerMesh(kind)), taken: TRACK_OFFSETS.map(() => false) });
}

// ---- questions about the course ----
const nearestLane = (x) => LANE_X.reduce((best, lx, i) => (Math.abs(x - lx) < Math.abs(x - LANE_X[best]) ? i : best), 0);

// Is there a train right next to the runner in this lane that it would bump into? (Fine if you're up on the roofs.)
export function trainBeside(lane, y = 0) {
  if (y >= ROOF_Y - 0.3) return false;
  return course.obstacles.some(o => o.type === 'train' && o.lane === lane &&
    game.d + PLAYER_D / 2 > o.s && game.d - PLAYER_D / 2 < o.s + o.len);
}

// Height of the surface under a runner at sideways position x whose feet are at height y.
// Ramps always carry you up. A train roof only counts if you're already about level with it —
// otherwise you're running into the side or front of the train (that's a crash, see collisions.js).
export function groundAt(x, y) {
  // Look slightly ahead (the world moves after the runner each frame), so the ramp's top lines up with the roof.
  const lane = nearestLane(x), front = game.d + PLAYER_D / 2 + 0.6;
  let g = 0;
  for (const o of course.obstacles) {
    if (o.lane !== lane) continue;
    if (o.type === 'ramp' && front >= o.s && game.d <= o.s + o.len) {
      g = Math.max(g, clamp((front - o.s) / o.len, 0, 1) * ROOF_Y);
    } else if (o.type === 'train' && front > o.s && game.d - PLAYER_D / 2 < o.s + o.len && y >= ROOF_Y - STEP_UP) {
      g = Math.max(g, ROOF_Y);
    }
  }
  return g;
}

function trainIn(lane, a, b) {
  return course.obstacles.some(o => (o.type === 'train' || o.type === 'ramp') && o.lane === lane && o.s < b && o.s + o.len > a);
}
function laneBusy(lane, a, b) {
  return course.obstacles.some(o => o.lane === lane && o.s < b && o.s + o.len > a);
}
// Fairness rule: trains in different lanes never overlap (with a margin), so there's always a free lane
// you can reach — except "walls" (two trains side by side) which are spawned together and seen from far away.
function trainConflict(lane, a, b) {
  return course.obstacles.some(o => (o.type === 'train' || o.type === 'ramp') && o.lane !== lane && o.s < b + 12 && o.s + o.len > a - 12);
}

// Remove coins and power-ups a moving train would run through (so they don't lure you into its lane).
function clearPath(lane, a, b) {
  for (const key of ['coins', 'powers']) {
    course[key] = course[key].filter(c => {
      if (c.lane === lane && c.s > a && c.s < b) { c.meshes.forEach(removeMesh); return false; }
      return true;
    });
  }
}

// Moving trains roll towards the runners; they sound the horn once when they get close.
export function moveTrains(dt) {
  for (const o of course.obstacles) {
    o.prevS = o.s;
    if (!o.vel) continue;
    o.s -= o.vel * dt;
    if (!o.honked && o.s - game.d < 75) { o.honked = true; sfx.horn(); }
  }
}

// Coins up a ramp and along the roof, so the ramp is worth taking.
function roofCoins(t) {
  if (t.ramp) for (let i = 1; i < 4; i++) addCoin(t.lane, t.ramp.s + i * 2.1, (i * 2.1 / RAMP_LEN) * ROOF_Y + 1.0);
  for (let z = 1.2; z < t.len - 0.6; z += 2.2) addCoin(t.lane, t.s + z, ROOF_Y + 1.0);
}

// ---- the daily challenge ----
// Everyone must get the same course, so difficulty and speed don't adapt to the player: they rise with
// distance on a fixed curve, and each row is built from its own position rather than the moment it spawns.
export const dailyRating = (d) => clamp(0.3 + d / 2500, 0, 1);
export function dailySpeed(d) {
  const r = dailyRating(d), tier = r > 0.72 ? 2 : r > 0.42 ? 1 : 0;
  return Math.min([START_SPEED + 1.5, START_SPEED + 5, MAX_SPEED][tier], START_SPEED + d * 0.009);
}
const rowAt = (s) => (game.daily ? Math.max(0, s - VIEW_AHEAD) : game.d);
const rowSpeed = (s) => (game.daily ? dailySpeed(rowAt(s)) : game.speed);

// ---- generating one row of obstacles at distance s ----
function makeRow(s) {
  const at = rowAt(s), speed = rowSpeed(s), rating = game.daily ? dailyRating(at) : game.ai.rating;
  const difficulty = Math.max(clamp((speed - START_SPEED) / (MAX_SPEED - START_SPEED), 0, 1), rating);
  const row = [];

  // Moving trains: a lane is first kept clear for a stretch ahead, then a train is launched into it
  // that rolls towards you through that empty stretch. While a lane is reserved, no walls are built,
  // so you always have somewhere to go.
  const res = course.reserve;
  if (res && s >= res.trainS) {
    const len = cpick([12, 18]), vel = crand(6, 9) + difficulty * 5;
    clearPath(res.lane, res.startS, s + len);
    row.push(addTrain(res.lane, s, len, false, vel));
    course.reserve = null;
  } else if (!res && at > 25 && crandom() < 0.2 + 0.2 * difficulty + rating * 0.08) {
    // The rival watches the lane the runner is favoring and occasionally sends a train
    // there after a long, clearly telegraphed approach. Fairness reservations still apply.
    const watchedLane = game.daily ? cpick([0, 1, 2]) : game.ai.predictedLane ?? 1;
    const lane = crandom() < rating * 0.62 ? watchedLane : cpick([0, 1, 2]);
    if (!laneBusy(lane, s - 4, s + 4)) course.reserve = { lane, startS: s, trainS: s + 115 };
  }
  const blocked = course.reserve ? course.reserve.lane : row.length ? row[0].lane : -1;
  const open = (l) => l !== blocked;

  if (blocked < 0 && crandom() < 0.14 + 0.18 * difficulty) {   // a wall of two trains (often with a ramp to climb it)
    const lanes = cshuffle([0, 1, 2]).slice(0, 2);
    const len = cpick([18, 22]);
    const rampLane = crandom() < 0.6 ? lanes[0] : -1;
    if (lanes.every(l => !trainConflict(l, s - RAMP_LEN, s + len) && !laneBusy(l, s - RAMP_LEN - 2, s + len))) {
      for (const l of lanes) {
        const t = addTrain(l, s, len, l === rampLane);
        row.push(t);
        if (t.ramp && crandom() < 0.8) roofCoins(t);
      }
    }
  }
  if (!row.length || (row.length === 1 && row[0].moving)) {   // 1 or 2 single obstacles
    const n = blocked >= 0 ? 1 : crandom() < 0.3 + 0.35 * difficulty ? 2 : 1;
    const lanes = cshuffle([0, 1, 2].filter(open)).slice(0, n);
    for (const l of lanes) {
      if (laneBusy(l, s - 3, s + 3)) continue;
      const r = crandom();
      let type = r < 0.42 ? 'train' : r < 0.72 ? 'hurdle' : 'gate';
      if (type === 'train') {
        const len = cpick([12, 18, 22]);
        const withRamp = crandom() < 0.5;
        const a = withRamp ? s - RAMP_LEN : s;
        if (trainConflict(l, a, s + len) || laneBusy(l, a - 2, s + len)) type = crandom() < 0.5 ? 'hurdle' : 'gate';
        else {
          const t = addTrain(l, s, len, withRamp);
          row.push(t);
          if (withRamp && crandom() < 0.7) roofCoins(t);
          continue;
        }
      }
      row.push(addObstacle(type, l, s, 0.3, { variant: type === 'hurdle' && crandom() < 0.4 ? 'barrier' : 'hurdle' }));
    }
  }

  // Prefer a reachable clear lane for the next row. Existing train reservations and
  // long trains also count as blocked. Remove newly placed hazards if no route remains.
  const occupied = [0, 1, 2].filter(l => laneBusy(l, s - 1, s + 3) || trainIn(l, s - 1, s + 3));
  let routes = safeRoute(occupied, course.routes, s - (course.lastRowS ?? s - 25), speed);
  if (!routes.length) {
    const protect = course.routes[0] ?? 1;
    for (const o of course.obstacles.filter(o => o.lane === protect && o.s >= s - RAMP_LEN && o.s <= s && row.includes(o))) {
      for (const item of [o, o.ramp].filter(Boolean)) {
        item.meshes.forEach(removeMesh);
        course.obstacles = course.obstacles.filter(x => x !== item);
      }
      row.splice(row.indexOf(o), 1);
    }
    routes = safeRoute([0, 1, 2].filter(l => laneBusy(l, s - 1, s + 3)), course.routes, s - (course.lastRowS ?? s - 25), speed);
  }
  course.routes = routes.length ? routes : course.routes;
  course.lastRowS = s;

  if (crandom() < 0.7) {                                     // a line of coins in a lane without a train
    const free = [0, 1, 2].filter(l => open(l) && !trainIn(l, s - 4, s + 16));
    if (free.length) {
      const l = crandom() < 0.75 ? (course.routes.find(l => free.includes(l)) ?? cpick(free)) : cpick(free);
      const ob = row.find(o => o.lane === l);
      if (ob && ob.type === 'hurdle') {       // arc over the hurdle
        for (let i = -3; i <= 3; i++) addCoin(l, s + 0.15 + i * 1.7, 1.0 + 1.25 * (1 - (i / 3) ** 2));
      } else if (ob && ob.type === 'gate') {  // low line under the gate
        for (let i = -2; i <= 2; i++) addCoin(l, s + i * 1.8, 0.55);
      } else {
        for (let i = 0; i < 6; i++) addCoin(l, s + 2 + i * 2.2, 1.0);
      }
    }
  }

  // Now and then a power-up floats in a free lane.
  if (s >= course.nextPowerS) {
    const free = [0, 1, 2].filter(l => open(l) && !laneBusy(l, s + 4, s + 10) && !trainIn(l, s, s + 12));
    if (free.length) {
      const kinds = Object.keys(POWERUPS);
      const skill = game.daily ? 0.5 : director.skill;
      const kind = skill < 0.4 && crandom() < 0.55 ? cpick(['board', 'sneakers']) : cpick(kinds);
      addPower(kind, course.routes.find(l => free.includes(l)) ?? cpick(free), s + 7);
      course.nextPowerS = s + crand(180, 300);
    }
  }
}

// Keep the course filled up to VIEW_AHEAD units in front. Rows get further apart as speed rises.
export function spawn() {
  while (course.spawnS < game.d + VIEW_AHEAD) {
    makeRow(course.spawnS);
    course.spawnS += Math.max(19, rowSpeed(course.spawnS) * Math.max(1.4, reactionWindow() + 0.4)) + crand(0, 12);
  }
}

// A trail of sky coins for the jetpack (the jetpack flies over all obstacles).
export function jetpackCoins(fromS, toS) {
  let lane = pick([0, 1, 2]);
  for (let s = fromS; s < toS; s += 2.4) {
    if (Math.random() < 0.06) lane = Math.max(0, Math.min(2, lane + pick([-1, 1])));
    addCoin(lane, s, JET_Y + 0.9);
  }
}

// Throw away things the runners have passed.
export function cleanup() {
  course.obstacles = course.obstacles.filter(o => {
    if (o.s + o.len < game.d - 14) {
      if (!o.learned && o.type !== 'ramp' && game.state === 'playing') {
        o.learned = true; game.ai.clean++; passedObstacle();
        if (game.ai.clean % 3 === 0 && !game.daily) game.ai.rating = Math.min(1, game.ai.rating + 0.035);
      }
      o.meshes.forEach(removeMesh); return false;
    }
    return true;
  });
  for (const key of ['coins', 'powers']) {
    course[key] = course[key].filter(c => {
      if (c.s < game.d - 8) { c.meshes.forEach(removeMesh); return false; }
      return true;
    });
  }
}

export function resetCourse(firstRowAt = 45) {
  for (const o of course.obstacles) o.meshes.forEach(removeMesh);
  for (const c of [...course.coins, ...course.powers]) c.meshes.forEach(removeMesh);
  course.obstacles = [];
  course.coins = [];
  course.powers = [];
  course.spawnS = firstRowAt;
  course.nextPowerS = firstRowAt + 60;
  course.reserve = null;
  course.routes = [0, 1, 2]; course.lastRowS = null;
}

// Place every obstacle/coin mesh relative to the runners (z = how far ahead, negative = in front).
// runnerPos(t) gives where player t's runner is, so magnet coins can fly to it.
export function updateCourseMeshes(dt, runnerPos) {
  const now = performance.now() / 1000;
  for (const o of course.obstacles) {
    o.meshes.forEach((m, t) => m.position.set(TRACK_OFFSETS[t] + LANE_X[o.lane], 0, game.d - o.s - o.len / 2));
    if (o.moving) for (const m of o.meshes) if (m.userData.warn) m.userData.warn.visible = Math.sin(now * 10) > 0;
    if (o.type === 'gate') {
      const on = Math.sin(now * 8) > 0;
      for (const m of o.meshes) m.userData.lights?.forEach((l, k) => (l.visible = (k === 0) === on));
    }
  }
  for (const c of course.coins) {
    c.meshes.forEach((m, t) => {
      if (m.userData.baseScale === undefined) m.userData.baseScale = m.scale.x;
      if (c.fly[t] > 0) {                     // pulled in by a magnet
        c.fly[t] = Math.min(1, c.fly[t] + dt * 5);
        const p = runnerPos(t);
        m.position.x += (p.x - m.position.x) * c.fly[t];
        m.position.y += (p.y + 1 - m.position.y) * c.fly[t];
        m.position.z += (0 - m.position.z) * c.fly[t];
        m.scale.setScalar(Math.max(0.01, m.userData.baseScale * (1 - c.fly[t] * 0.6)));
        if (c.fly[t] >= 1) m.visible = false;
      } else {
        m.position.set(TRACK_OFFSETS[t] + LANE_X[c.lane], c.y, game.d - c.s);
        m.visible = !c.taken[t];
      }
      m.rotation.y += dt * 4;
    });
  }
  for (const p of course.powers) {
    p.meshes.forEach((m, t) => {
      m.position.set(TRACK_OFFSETS[t] + LANE_X[p.lane], p.y + Math.sin(now * 3 + p.s) * 0.12, game.d - p.s);
      m.userData.spin.rotation.y += dt * 2.2;
      m.userData.ring.rotation.z += dt * 1.5;
      m.userData.ring.scale.setScalar(1 + Math.sin(now * 4) * 0.06);
      m.visible = !p.taken[t];
    });
  }
}
