// Step 5 of body tracking: turn body position into game actions.
// All distances are in shoulder-widths (b.w), so the same thresholds work near or far from the camera.
import { settings } from '../config.js';
import { controlsActive } from '../game/state.js';
import { setLane, jump, startDuck } from '../game/runner.js';
import { LM } from './poseModel.js';

export function readGestures(p, r, now) {
  const b = p.base, s = p.s;
  p.dx = (s.x - b.x) / b.w;     // how far you've stepped sideways (+ = right)
  p.rise = (b.y - s.y) / b.w;   // how far your shoulders went up (+ = up, − = down)

  // ---- LANES: where you stand is your lane. ----
  // Hysteresis (h): you must step a bit further to change lane than to stay in it, so it doesn't flicker
  // when you stand right on the boundary.
  const T = settings.laneT, h = 0.1;
  let lane = p.lane;
  if (p.dx > T + h) lane = 2;
  else if (p.dx < -(T + h)) lane = 0;
  else if (Math.abs(p.dx) < T - h) lane = 1;
  if (lane !== p.lane) { p.lane = lane; setLane(r, lane); }

  // ---- JUMP: shoulders rise above the threshold. Fires once, then must come back down to "re-arm". ----
  if (p.jumpArmed && p.rise > settings.jumpT && now > p.ignoreJumpUntil && !p.duck) {
    p.jumpArmed = false;
    p.ignoreDuckUntil = now + 650;     // your knees bend when you land — don't mistake that for a duck
    p.jumpFlashUntil = now + 350;
    jump(r);
  } else if (!p.jumpArmed && p.rise < settings.jumpT * 0.45) {
    p.jumpArmed = true;
  }

  // ---- DUCK: shoulders drop below the threshold. Rolls for as long as you stay down. ----
  const drop = -p.rise;
  if (!p.duck && drop > settings.duckT && now > p.ignoreDuckUntil) {
    p.duck = true;
    startDuck(r);
  } else if (p.duck && drop < settings.duckT * 0.6) {
    p.duck = false;
    p.ignoreJumpUntil = now + 300;     // standing back up shouldn't count as a jump
  }
  r.poseDuck = p.duck && controlsActive();

  // ---- Slowly follow small posture changes while standing normally (e.g. shifting your weight). ----
  if (!p.duck && p.jumpArmed && Math.abs(p.rise) < settings.jumpT * 0.35) {
    b.y += (s.y - b.y) * 0.01;
    b.w += (s.w - b.w) * 0.004;
  }
}

// Both wrists above the nose = "hands up" (used to start the game without touching the keyboard).
export function handsRaised(lm) {
  const nose = lm[LM.NOSE], lw = lm[LM.L_WRIST], rw = lm[LM.R_WRIST];
  return lw.y < nose.y - 0.03 && rw.y < nose.y - 0.03 && lw.y > -0.05 && rw.y > -0.05;
}
