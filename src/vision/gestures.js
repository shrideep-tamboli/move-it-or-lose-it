// Step 5 of body tracking: turn body position into game actions.
// All distances are in shoulder-widths (b.w), so the same thresholds work near or far from the camera.
import { settings } from '../config.js';
import { controlsActive } from '../game/state.js';
import { setLane, jump, startDuck } from '../game/runner.js';
import { rideBoard } from '../game/game.js';
import { game } from '../game/state.js';
import { LM } from './poseModel.js';
import { camInfo } from './tracking.js';

// Look a little ahead along a fast, deliberate motion (capped), so an action fires while you are
// still moving instead of only after you have fully arrived. Slow drift (below MIN_SPEED) is ignored.
const LEAD = 0.1;        // seconds of look-ahead
const MIN_SPEED = 1.6;   // shoulder-widths per second
const ahead = (v, cap) => Math.abs(v) <= MIN_SPEED ? 0
  : Math.max(-cap, Math.min(cap, (v - Math.sign(v) * MIN_SPEED) * LEAD));

export function readGestures(p, r, now) {
  const b = p.base, s = p.s;
  p.dx = (s.x - b.x) / b.w;     // how far you've stepped sideways (+ = right)
  p.rise = (b.y - s.y) / b.w;   // how far your shoulders went up (+ = up, − = down)
  const dx = p.dx + ahead(p.vx || 0, 0.2);
  const rise = p.rise + ahead(p.vRise || 0, settings.jumpT * 0.5);
  const dropAhead = -p.rise + ahead(-(p.vRise || 0), settings.duckT * 0.3);

  // ---- LANES: where you stand is your lane. ----
  // Hysteresis (h): you must step a bit further to change lane than to stay in it, so it doesn't flicker
  // when you stand right on the boundary.
  const T = settings.laneT, h = 0.1;
  let lane = p.lane;
  if (dx > T + h) lane = 2;
  else if (dx < -(T + h)) lane = 0;
  else if (Math.abs(dx) < T - h) lane = 1;
  if (lane !== p.lane) { p.lane = lane; setLane(r, lane); }

  // ---- JUMP: shoulders rise above the threshold. Fires once, then must come back down to "re-arm". ----
  if (p.jumpArmed && rise > settings.jumpT && now > p.ignoreJumpUntil && !p.duck) {
    p.jumpArmed = false;
    p.ignoreDuckUntil = now + 650;     // your knees bend when you land — don't mistake that for a duck
    p.jumpFlashUntil = now + 350;
    jump(r);
  } else if (!p.jumpArmed && p.rise < settings.jumpT * 0.45) {
    p.jumpArmed = true;
  }

  // ---- DUCK: shoulders drop below the threshold. Rolls for as long as you stay down. ----
  const drop = -p.rise;
  if (!p.duck && dropAhead > settings.duckT && now > p.ignoreDuckUntil) {
    p.duck = true;
    startDuck(r);
  } else if (p.duck && drop < settings.duckT * 0.6) {
    p.duck = false;
    p.ignoreJumpUntil = now + 300;     // standing back up shouldn't count as a jump
  }
  r.poseDuck = p.duck && controlsActive();

  // ---- HOVERBOARD: raise a hand above your head and hold it there for about half a second. ----
  // The hand must come down again before it can fire a second time, and raised hands from the
  // "hands up to start" gesture don't count until they have been lowered once during the run.
  const up = !!p.lm && handRaised(p.lm);
  if (!up || game.state !== 'playing') {
    p.boardSince = 0;
    p.boardArmed = !up;
  } else if (p.boardArmed) {
    p.boardSince ||= now;
    if (now - p.boardSince >= 450) {
      p.boardArmed = false;
      p.boardFlashUntil = now + 700;
      rideBoard(r);
    }
  }

  // ---- Slowly follow small posture changes while standing normally (e.g. shifting your weight). ----
  if (!p.duck && p.jumpArmed && Math.abs(p.rise) < settings.jumpT * 0.35) {
    b.y += (s.y - b.y) * 0.01;
    b.w += (s.w - b.w) * 0.004;
  }
}

// Either wrist clearly above the nose (used for the hoverboard).
export function handRaised(lm) {
  const nose = lm[LM.NOSE];
  return [lm[LM.L_WRIST], lm[LM.R_WRIST]].some(w => (w.visibility ?? 1) > 0.5 && w.y < nose.y - 0.06 && w.y > -0.05);
}

// Both wrists above the nose = "hands up" (used to start the game without touching the keyboard).
export function handsRaised(lm) {
  const nose = lm[LM.NOSE], lw = lm[LM.L_WRIST], rw = lm[LM.R_WRIST];
  return lw.y < nose.y - 0.03 && rw.y < nose.y - 0.03 && lw.y > -0.05 && rw.y > -0.05;
}

// Use shoulder-relative coordinates so mirrored cameras work the same way.
// null means uncertain and cannot count as an intentional release.
export function pauseGesture(lm) {
  const ls = lm[LM.L_SHOULDER], rs = lm[LM.R_SHOULDER];
  const le = lm[LM.L_ELBOW], re = lm[LM.R_ELBOW];
  const lw = lm[LM.L_WRIST], rw = lm[LM.R_WRIST];
  const visible = (v, min) => v && (v.visibility ?? 1) >= min &&
    v.x >= 0 && v.x <= 1 && v.y >= 0 && v.y <= 1;
  if (![ls,rs].every(v => visible(v,.65)) || ![lw,rw].every(v => visible(v,.48))) return null;
  const span = ls.x - rs.x;
  if (Math.abs(span) < .045) return null;
  const x = v => (v.x - (ls.x + rs.x)/2) / span;
  const y = v => (v.y - (ls.y + rs.y)/2) / (Math.abs(span) * camInfo.aspect);
  if (x(lw) > .1 && x(rw) < -.1) return false;
  if (![le,re].every(v => visible(v,.55))) return null;

  // Both elbows stay on their own sides, below the hands. Each forearm
  // reaches across the chest toward the opposite upper arm or shoulder.
  function folded(elbow, wrist, side) {
    const outer = side*x(elbow), reach = -side*x(wrist);
    return outer > .12 && outer < 1.05 && y(elbow) > .18 && y(elbow) < 1.13 &&
      reach > .16 && reach < .79 && outer + reach > .49 &&
      y(wrist) > -.24 && y(wrist) < .69 && y(elbow) - y(wrist) > .07;
  }
  return folded(le,lw,1) && folded(re,rw,-1) && Math.abs(y(lw)-y(rw)) < .48 ? true : null;
}
