// Collision checks: does the runner's box overlap an obstacle's box (crash) or a coin (collect)?
import { LANE_X, PLAYER_H, DUCK_H, PLAYER_D, LANE_HIT } from '../config.js';
import { game } from './state.js';
import { course } from './course.js';
import { isDucking } from './runner.js';
import { sfx } from '../audio.js';

// Three overlap tests — along the track (z), sideways (x) and up/down (y). All three must overlap to crash.
export function hitsObstacle(r) {
  const height = isDucking(r) ? DUCK_H : PLAYER_H;     // rolling makes you shorter
  for (const o of course.obstacles) {
    if (game.d + PLAYER_D / 2 <= o.s || game.d - PLAYER_D / 2 >= o.s + o.len) continue;   // not level with it
    if (Math.abs(r.x - LANE_X[o.lane]) >= LANE_HIT) continue;                              // different lane
    if (r.y >= o.y1 || r.y + height <= o.y0) continue;                                     // jumped over / rolled under
    return true;
  }
  return false;
}

export function collectCoins(r) {
  const height = isDucking(r) ? DUCK_H : PLAYER_H;
  for (const c of course.coins) {
    if (c.taken[r.i]) continue;
    if (Math.abs(c.s - game.d) < 0.7 && Math.abs(r.x - LANE_X[c.lane]) < 0.9 &&
        c.y + 0.35 > r.y && c.y - 0.35 < r.y + height) {
      c.taken[r.i] = true;
      r.coins++;
      sfx.coin(r.i);
    }
  }
}
