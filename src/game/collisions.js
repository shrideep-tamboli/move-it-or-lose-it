// Collision checks: does the runner's box overlap an obstacle's box (crash), a coin or a power-up (collect)?
import { LANE_X, PLAYER_H, DUCK_H, PLAYER_D, LANE_HIT, ROOF_Y } from '../config.js';
import { game } from './state.js';
import { course, jetpackCoins } from './course.js';
import { isDucking, givePower } from './runner.js';
import { fx } from '../world/effects.js';
import { sfx } from '../audio.js';

const overlapsRange = (a0, a1, b0, b1) => Math.max(a0, a1) >= b0 && Math.min(a0, a1) <= b1;
function laneAlongFrame(r, lane, margin) {
  const x0 = r.prevX ?? r.x, x1 = r.x;
  const closest = Math.max(Math.min(x0, x1), Math.min(Math.max(x0, x1), LANE_X[lane]));
  return Math.abs(closest - LANE_X[lane]) < margin;
}

// Three overlap tests — along the track (z), sideways (x) and up/down (y). All three must overlap to crash.
// Returns the obstacle that was hit, or null. Ramps are surfaces, not obstacles, so they're skipped.
export function hitObstacle(r) {
  if (r.invuln > 0) return null;
  const height = isDucking(r) ? DUCK_H : PLAYER_H;     // rolling makes you shorter
  for (const o of course.obstacles) {
    if (o.type === 'ramp' || o.smashed?.[r.i]) continue;   // an obstacle your hoverboard already took can't hit you again
    // Sweep runner progress against obstacle progress across the frame; endpoint-only
    // overlap can miss narrow hazards when a slow frame advances more than their width.
    const rel0 = (game.prevD ?? game.d) - (o.prevS ?? o.s);
    const rel1 = game.d - o.s;
    if (!overlapsRange(rel0, rel1, -PLAYER_D / 2, o.len + PLAYER_D / 2)) continue;
    if (!laneAlongFrame(r, o.lane, LANE_HIT)) continue;
    if (r.y >= o.y1 - 0.06 || r.y + height <= o.y0) continue;                              // over it (or on the roof) / rolled under
    return o;
  }
  return null;
}

// The hoverboard takes one hit instead of you: it smashes to pieces and you keep running, flickering
// for a moment while you can't be hit. Hitting a train with it bounces you up onto the roof.
export function absorbHit(r, o) {
  if (r.power.board <= 0) return false;
  r.power.board = 0;
  r.combo = 0; r.saves++;                       // a hit ends the dodge streak
  (o.dodged ||= [])[r.i] = true;               // and this obstacle doesn't count as a dodge
  (o.smashed ||= [])[r.i] = true;              // run on through it: it can't hit you again once the flicker ends
  r.invuln = 1.2;
  r.smashT = 0.22;                              // the board implodes under your feet (runnerModel.js)
  fx.boardSmash(r.ox + r.x, r.y, 0, game.speed);
  if (o.type === 'train') { r.y = ROOF_Y + 0.05; r.vy = 5; }
  r.shake = 0.35;
  sfx.boardHit();
  return true;
}

const coinValue = (r) => (r.power.star > 0 ? 2 : 1);

export function collectCoins(r) {
  const height = isDucking(r) ? DUCK_H : PLAYER_H;
  const magnet = r.power.magnet > 0;
  for (const c of course.coins) {
    if (c.taken[r.i]) continue;
    const ahead = c.s - game.d, ahead0 = c.s - (game.prevD ?? game.d);
    const laneTouch = laneAlongFrame(r, c.lane, 0.9);
    const touching = overlapsRange(ahead0, ahead, -0.7, 0.7) && laneTouch && c.y + 0.35 > r.y && c.y - 0.35 < r.y + height;
    const pulled = magnet && overlapsRange(ahead0, ahead, -0.5, 9) && Math.abs(c.y - (r.y + 1)) < 3.2;
    if (touching || pulled) {
      c.taken[r.i] = true;
      if (pulled && !touching) c.fly[r.i] = 0.01;     // let it fly to the runner (see updateCourseMeshes)
      r.coins += coinValue(r);
      sfx.coin(r.i, game.bot && r.i === 1 ? 0.35 : 1);
      fx.coin(r.ox + LANE_X[c.lane], c.y, -ahead);
    }
  }
}

export function collectPowers(r) {
  const height = isDucking(r) ? DUCK_H : PLAYER_H;
  for (const p of course.powers) {
    if (p.taken[r.i]) continue;
    const ahead0 = p.s - (game.prevD ?? game.d), ahead1 = p.s - game.d;
    if (overlapsRange(ahead0, ahead1, -0.9, 0.9) && laneAlongFrame(r, p.lane, 1.0) && p.y + 0.7 > r.y && p.y - 0.7 < r.y + height) {
      p.taken[r.i] = true;
      givePower(r, p.kind);
      if (p.kind === 'jetpack') jetpackCoins(game.d + 12, game.d + game.speed * 5.4);
      sfx.power();
      fx.power(r.ox + LANE_X[p.lane], p.y, 0, 0xffe08a);
      r.lastPower = p.kind;
      r.powerFlash = 1.2;
    }
  }
}
