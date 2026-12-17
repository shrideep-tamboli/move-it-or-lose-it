// The course: which obstacles and coins appear where, generated just ahead of the runners.
// Positions are distances along the track (s). A thing at s is (s - game.d) units ahead of the runner.
// All runners share one course, so a 2-player race is fair — each track just shows its own copy.
import { game } from './state.js';
import { LANE_X, START_SPEED, MAX_SPEED, VIEW_AHEAD, TRACK_OFFSETS, PLAYER_D } from '../config.js';
import { buildObstacleMesh, buildCoinMesh, removeMesh } from '../world/meshes.js';
import { clamp, rand, pick } from '../utils.js';

export const course = { obstacles: [], coins: [], spawnS: 0 };
const TRAIN_COLORS = ['#d94841', '#2f7fd8', '#e7a321', '#2fa36a'];

// Vertical extent of each obstacle type: you must be above y1 or below y0 to get past it.
const HEIGHTS = { hurdle: [0, 0.95], gate: [1.3, 2.7], train: [0, 3.1] };

function addObstacle(type, lane, s, len = 0.3, color) {
  const [y0, y1] = HEIGHTS[type];
  const o = { type, lane, s, len, color, y0, y1 };
  o.meshes = TRACK_OFFSETS.map(() => buildObstacleMesh(o));   // one copy per player's track
  course.obstacles.push(o);
  return o;
}
function addCoin(lane, s, y) {
  course.coins.push({ lane, s, y, meshes: TRACK_OFFSETS.map(buildCoinMesh), taken: TRACK_OFFSETS.map(() => false) });
}

// ---- questions about the course ----
export function trainBeside(lane) {   // is a train right next to the runner in this lane?
  return course.obstacles.some(o => o.type === 'train' && o.lane === lane &&
    game.d + PLAYER_D / 2 > o.s && game.d - PLAYER_D / 2 < o.s + o.len);
}
function trainIn(lane, a, b) {
  return course.obstacles.some(o => o.type === 'train' && o.lane === lane && o.s < b && o.s + o.len > a);
}
function laneBusy(lane, a, b) {
  return course.obstacles.some(o => o.lane === lane && o.s < b && o.s + o.len > a);
}
// Fairness rule: trains in different lanes never overlap (with a margin), so there's always a free lane
// you can reach — except "walls" (two trains side by side) which are spawned together and seen from far away.
function trainConflict(lane, a, b) {
  return course.obstacles.some(o => o.type === 'train' && o.lane !== lane && o.s < b + 12 && o.s + o.len > a - 12);
}

// ---- generating one row of obstacles at distance s ----
function makeRow(s) {
  const difficulty = clamp((game.speed - START_SPEED) / (MAX_SPEED - START_SPEED), 0, 1);
  const row = [];

  if (Math.random() < 0.12 + 0.18 * difficulty) {          // a wall of two trains
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, 2);
    const len = pick([12, 16, 20]);
    if (lanes.every(l => !trainConflict(l, s, s + len) && !laneBusy(l, s - 2, s + len))) {
      const color = pick(TRAIN_COLORS);
      for (const l of lanes) row.push(addObstacle('train', l, s, len, color));
    }
  }
  if (!row.length) {                                         // 1 or 2 single obstacles
    const n = Math.random() < 0.3 + 0.35 * difficulty ? 2 : 1;
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, n);
    for (const l of lanes) {
      if (laneBusy(l, s - 3, s + 3)) continue;
      const r = Math.random();
      let type = r < 0.38 ? 'train' : r < 0.7 ? 'hurdle' : 'gate';
      if (type === 'train') {
        const len = pick([10, 14, 18]);
        if (trainConflict(l, s, s + len)) type = Math.random() < 0.5 ? 'hurdle' : 'gate';
        else { row.push(addObstacle('train', l, s, len, pick(TRAIN_COLORS))); continue; }
      }
      row.push(addObstacle(type, l, s));
    }
  }

  if (Math.random() < 0.7) {                                 // a line of coins in a lane without a train
    const free = [0, 1, 2].filter(l => !trainIn(l, s - 4, s + 16));
    if (free.length) {
      const l = pick(free);
      const ob = row.find(o => o.lane === l);
      if (ob && ob.type === 'hurdle') {       // arc over the hurdle
        for (let i = -3; i <= 3; i++) addCoin(l, s + 0.15 + i * 1.7, 0.9 + 1.25 * (1 - (i / 3) ** 2));
      } else if (ob && ob.type === 'gate') {  // low line under the gate
        for (let i = -2; i <= 2; i++) addCoin(l, s + i * 1.8, 0.55);
      } else {
        for (let i = 0; i < 6; i++) addCoin(l, s + 2 + i * 2.2, 1.0);
      }
    }
  }
}

// Keep the course filled up to VIEW_AHEAD units in front. Rows get further apart as speed rises.
export function spawn() {
  while (course.spawnS < game.d + VIEW_AHEAD) {
    makeRow(course.spawnS);
    course.spawnS += Math.max(17, game.speed * 1.35) + rand(0, 12);
  }
}

// Throw away things the runners have passed.
export function cleanup() {
  course.obstacles = course.obstacles.filter(o => {
    if (o.s + o.len < game.d - 14) { o.meshes.forEach(removeMesh); return false; }
    return true;
  });
  course.coins = course.coins.filter(c => {
    if (c.s < game.d - 6) { c.meshes.forEach(removeMesh); return false; }
    return true;
  });
}

export function resetCourse(firstRowAt = 45) {
  for (const o of course.obstacles) o.meshes.forEach(removeMesh);
  for (const c of course.coins) c.meshes.forEach(removeMesh);
  course.obstacles = [];
  course.coins = [];
  course.spawnS = firstRowAt;
}

// Place every obstacle/coin mesh relative to the runners (z = how far ahead, negative = in front).
export function updateCourseMeshes(dt) {
  for (const o of course.obstacles) {
    o.meshes.forEach((m, t) => m.position.set(TRACK_OFFSETS[t] + LANE_X[o.lane], 0, game.d - o.s - o.len / 2));
  }
  for (const c of course.coins) {
    c.meshes.forEach((m, t) => {
      m.position.set(TRACK_OFFSETS[t] + LANE_X[c.lane], c.y, game.d - c.s);
      m.rotation.y += dt * 4;
      m.visible = !c.taken[t];
    });
  }
}
