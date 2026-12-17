// Live course tuning shared by both players. All measurements stay in this run.
import { game } from './state.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const director = { skill: 0.35, reaction: 0.85, samples: 0, passes: 0, pending: new Map(), lastAction: new Map(), tipAt: -Infinity, rewardCursor: 0 };
export function resetDirector() {
  Object.assign(director, { skill: 0.35, reaction: 0.85, samples: 0, passes: 0, tipAt: -Infinity, rewardCursor: 0 });
  director.pending.clear(); director.lastAction.clear();
}
export function updateDirector(runners, obstacles, now) {
  for (const r of runners) {
    const action = r.jumpBuffer > 0 || r.y > r.ground + 0.12 ? 'jump' : r.rollT > 0 || r.poseDuck ? 'duck' : r.wantLane !== r.lane || Math.abs(r.x - (r.lane - 1) * 2.2) > 0.5 ? 'lane' : '';
    const previous = director.lastAction.get(r.i) || '';
    if (action && action !== previous) {
      const candidates = obstacles.filter(o => o.type !== 'ramp' && o.s > game.d && o.s - game.d < game.speed * 2.5);
      const target = candidates.sort((a, b) => a.s - b.s).find(o => o.lane === r.lane || o.lane === r.wantLane);
      const key = target && `${r.i}:${target.s}`;
      if (key && director.pending.has(key)) {
        const seconds = (now - director.pending.get(key)) / 1000;
        director.reaction = clamp(director.reaction * 0.8 + seconds * 0.2, 0.3, 1.5);
        director.samples++; director.pending.delete(key);
      }
    }
    director.lastAction.set(r.i, action);
    for (const o of obstacles) {
      const key = `${r.i}:${o.s}`, ahead = o.s - game.d;
      if (o.type !== 'ramp' && ahead > 0 && ahead < game.speed * 2 && o.lane === r.wantLane && !director.pending.has(key)) director.pending.set(key, now);
    }
  }
  for (const key of director.pending.keys()) if (Number(key.split(':')[1]) < game.d - 5) director.pending.delete(key);
}
export function passedObstacle() {
  director.passes++;
  director.skill = clamp(director.skill + 0.008, 0, 1);
}
export function crashedObstacle(type) {
  director.skill = clamp(director.skill - 0.18, 0, 1);
  return ({ hurdle: 'Jump a little earlier over orange hurdles.', gate: 'Duck and hold until the gate passes.', train: 'Change lanes early when you see a train.' })[type] || 'Leave extra time for your next move.';
}
// Describe only what the game observed at impact. A jump may have been early or late,
// so the summary avoids claiming a precise cause without a timing measurement.
export function crashSummary(r, obstacle) {
  const type = obstacle?.type || 'obstacle';
  const action = r.rollT > 0 || r.poseDuck ? 'ducking' : r.y > r.ground + 0.12 ? 'airborne' : r.wantLane !== r.lane ? 'changing lanes' : 'running upright';
  const name = ({ hurdle: 'Hurdle', gate: 'Low gate', train: 'Train' })[type] || 'Obstacle';
  const advice = ({ hurdle: 'Jump before reaching the hurdle, or move into a clear lane.', gate: 'Duck before the gate and stay down until you pass it, or change lanes.', train: 'Move into a clear lane early, or use a ramp to reach the roof.' })[type] || 'Watch the next hazard and move into a clear lane.';
  return { name, action, lane: ['left', 'middle', 'right'][obstacle?.lane] || 'unknown', distance: Math.floor(game.d), advice };
}
export function reactionWindow() {
  return clamp(director.reaction + 0.35, 0.75, 1.85);
}
// Reserve at least one lane that can be reached from the previous row in the available time.
export function safeRoute(blocked, previous, distance, speed) {
  const free = [0, 1, 2].filter(l => !blocked.includes(l));
  const travel = Math.max(1, Math.floor(distance / Math.max(1, speed * 0.45)));
  return free.filter(l => previous.some(p => Math.abs(p - l) <= travel));
}
