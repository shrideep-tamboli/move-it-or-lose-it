// Step 4 of body tracking: learn each player's normal standing position ("baseline").
// Every movement is measured relative to this, so it works for tall/short people and any distance.
import { PLAYER_COUNT, settings } from '../config.js';
import { people, camInfo } from './tracking.js';
import { setBar } from '../ui/dom.js';
import { $ } from '../utils.js';

const SAMPLES = 36;   // about 1.2 seconds of video

export function resetCalibration() {
  for (const p of people) { p.calib = []; p.base = null; p.stable = false; p.candidate = null; }
}

// Collect samples while the person stands still. When the last SAMPLES readings barely move, use their average.
export function calibrationStep(p) {
  const say = (html) => { const el = $('cst' + p.i); if (el) el.innerHTML = html; };
  if (!p.present) {
    p.calib = []; p.stable = false; setBar('cbar' + p.i, 0);
    say("<strong>Can't see you yet</strong> — step into the camera view.");
    return;
  }
  p.calib.push({ ...p.s });
  if (p.calib.length > SAMPLES) p.calib.shift();
  setBar('cbar' + p.i, p.calib.length / SAMPLES);
  p.stable = false;
  if (p.calib.length < SAMPLES) { say('<strong>Stand still…</strong>'); return; }

  const mean = { x: 0, y: 0, w: 0 };
  for (const c of p.calib) { mean.x += c.x / SAMPLES; mean.y += c.y / SAMPLES; mean.w += c.w / SAMPLES; }
  const wobble = Math.max(...p.calib.map(c => Math.max(Math.abs(c.x - mean.x), Math.abs(c.y - mean.y) * 1.6)));
  if (wobble > mean.w * 0.18) { p.calib = p.calib.slice(-10); say('<strong>Hold still a moment…</strong>'); return; }
  if (mean.w < (PLAYER_COUNT === 2 ? 0.06 : 0.07)) { p.calib = p.calib.slice(-10); say('<strong>Come a little closer</strong> to the camera.'); return; }

  p.stable = true;
  p.candidate = mean;
  if (PLAYER_COUNT === 2) say('<strong>Ready ✓</strong> — waiting for the other player');
}

// When everyone is stable, lock in their baselines. Returns null (not yet) or info for the "ready" screen.
export function tryFinishCalibration() {
  if (!people.every(p => p.stable)) return null;

  if (PLAYER_COUNT === 2) {
    // Two players stepping towards each other must not end up in the same spot.
    const a = people[0].candidate, b = people[1].candidate;
    const gap = Math.abs(b.x - a.x) / ((a.w + b.w) / 2);   // either player may stand on either side
    const need = 2 * (settings.laneT + 0.1) + 1.6;
    if (gap < need) {
      const warn = $('calibWarn');
      if (warn) warn.innerHTML = `<span class="err">You're standing too close together — move apart a bit (about ${Math.ceil((need - gap) * 0.4 * 10) / 10} m more).</span>`;
      return null;
    }
  }

  for (const p of people) { p.base = { ...p.candidate }; p.lane = 1; p.jumpArmed = true; p.duck = false; }

  // 1 player: warn if they're far off-centre (side-steps may leave the picture).
  const off = (people[0].base.x - camInfo.aspect / 2) / camInfo.aspect;
  return { offCenter: PLAYER_COUNT === 1 && Math.abs(off) > 0.18 ? (off > 0 ? 'right' : 'left') : null };
}
