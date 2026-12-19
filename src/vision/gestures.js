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
const DUCK_HOLD = 140;   // ms the shoulders must stay below the squat line before it counts as a duck
const ahead = (v, cap) => Math.abs(v) <= MIN_SPEED ? 0
  : Math.max(-cap, Math.min(cap, (v - Math.sign(v) * MIN_SPEED) * LEAD));

export function readGestures(p, r, now) {
  const b = p.base, s = p.s;
  p.dx = (s.x - b.x) / b.w;     // how far you've stepped sideways (+ = right)
  p.rise = (b.y - s.y) / b.w;   // how far your shoulders went up (+ = up, − = down)
  const dx = p.dx + ahead(p.vx || 0, 0.2);
  const rise = p.rise + ahead(p.vRise || 0, settings.jumpT * 0.5);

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
    p.duckSince = 0;
    p.jumpFlashUntil = now + 350;
    jump(r);
  } else if (!p.jumpArmed && p.rise < settings.jumpT * 0.45) {
    p.jumpArmed = true;
  }

  // ---- DUCK: shoulders drop below the threshold. Rolls for as long as you stay down. ----
  // Bending your knees to "load" a jump dips the shoulders and comes straight back up, so a duck needs
  // a deep drop (the squat line) that is also held for DUCK_HOLD ms and is not already on its way up.
  const drop = -p.rise;
  const rising = (p.vRise || 0) > 0.6;
  if (drop > settings.duckT && !rising) p.duckSince ||= now;
  else if (!p.duck) p.duckSince = 0;
  if (!p.duck && p.duckSince && now - p.duckSince >= DUCK_HOLD && now > p.ignoreDuckUntil) {
    p.duck = true;
    startDuck(r);
  } else if (p.duck && drop < settings.duckT * 0.6) {
    p.duck = false;
    p.duckSince = 0;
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

// Either hand raised above the head (used for the hoverboard): wrist above the nose and roughly above
// its own shoulder, so an arm stretched out to the side for the pause "T" doesn't count.
export function handRaised(lm) {
  const nose = lm[LM.NOSE], a = camInfo.aspect;
  const ls = lm[LM.L_SHOULDER], rs = lm[LM.R_SHOULDER];
  const sw = Math.max(0.03, Math.hypot((ls.x - rs.x) * a, ls.y - rs.y));
  return [[lm[LM.L_WRIST], ls], [lm[LM.R_WRIST], rs]].some(([w, sh]) =>
    (w.visibility ?? 1) > 0.5 && w.y < nose.y - 0.06 && w.y > -0.05 && Math.abs(w.x - sh.x) * a / sw < 0.9);
}

// Both wrists above the nose = "hands up" (used to start the game without touching the keyboard).
export function handsRaised(lm) {
  const nose = lm[LM.NOSE], lw = lm[LM.L_WRIST], rw = lm[LM.R_WRIST];
  return lw.y < nose.y - 0.03 && rw.y < nose.y - 0.03 && lw.y > -0.05 && rw.y > -0.05;
}

// Pause gesture: a "T" — both arms stretched out to the sides, roughly at shoulder height.
// (Crossed arms were unreliable: the wrists hide in front of the chest and the model loses them.)
// Returns true for a T, false for anything else, null only when the shoulders can't be seen.
// Measured in shoulder widths from each shoulder, so it works at any distance and mirrored or not.
// Deliberately forgiving: arms a bit high or low still count, and a wrist that has left the picture
// is fine as long as the elbow is clearly out to the side.
export function pauseGesture(lm) {
  const a = camInfo.aspect;
  const ls = lm[LM.L_SHOULDER], rs = lm[LM.R_SHOULDER];
  const seen = (v, min = 0.3) => v && (v.visibility ?? 1) >= min;
  if (!seen(ls, 0.5) || !seen(rs, 0.5)) return null;
  const mid = (ls.x + rs.x) / 2;
  const sw = Math.hypot((ls.x - rs.x) * a, ls.y - rs.y);
  if (sw < 0.03) return null;
  const arm = (sh, el, wr) => {
    const out = Math.sign(sh.x - mid);                        // which way is "outwards" for this arm
    const reach = (v) => (v.x - sh.x) * out * a / sw;          // sideways distance from the shoulder
    const lift = (v) => (sh.y - v.y) / sw;                     // height above the shoulder
    if (!seen(el)) return false;
    const er = reach(el), elbowOut = er > 0.4 && lift(el) > -0.7 && lift(el) < 0.8;
    if (!seen(wr)) return elbowOut && er > 0.55;
    return elbowOut && reach(wr) > Math.max(0.85, er + 0.2) && lift(wr) > -0.9 && lift(wr) < 0.8;
  };
  return arm(ls, lm[LM.L_ELBOW], lm[LM.L_WRIST]) && arm(rs, lm[LM.R_ELBOW], lm[LM.R_WRIST]);
}
