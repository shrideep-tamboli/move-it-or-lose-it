// Draws on top of the webcam preview: each player's skeleton, their lane zones and the jump/duck lines.
import { PLAYER_COUNT, COLORS, NAMES, settings } from '../config.js';
import { people, camInfo, others } from '../vision/tracking.js';
import { $ } from '../utils.js';

// Pairs of landmark numbers to join with lines.
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28], [0, 11], [0, 12]];
const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26];

export function drawOverlay() {
  const c = $('ov'), dpr = Math.min(window.devicePixelRatio, 2);
  const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
  if (!W || !H) return;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const X = (hx) => hx / camInfo.aspect * W;   // tracking units (image heights, mirrored) → pixels
  const Y = (y) => y * H;
  const solo = PLAYER_COUNT === 1;

  // Other people in view are ignored: drawn faint grey so it's clear who the game is following.
  const mx = (q) => (1 - q.x) * W, my = (q) => q.y * H;
  g.strokeStyle = 'rgba(200,200,200,.35)'; g.lineWidth = 2 * dpr; g.lineCap = 'round';
  g.font = `bold ${10 * dpr}px system-ui, sans-serif`; g.fillStyle = 'rgba(220,220,220,.7)'; g.textAlign = 'center';
  for (const d of others) {
    const lm = d.lm;
    for (const [a, z] of BONES) { g.beginPath(); g.moveTo(mx(lm[a]), my(lm[a])); g.lineTo(mx(lm[z]), my(lm[z])); g.stroke(); }
    g.fillText('IGNORED', mx(lm[0]), my(lm[0]) - 14 * dpr);
  }
  g.textAlign = 'start';

  for (const p of people) {
    const col = COLORS[p.i], b = p.base;
    if (b) {
      const l1 = X(b.x - settings.laneT * b.w), l2 = X(b.x + settings.laneT * b.w);
      const reach = X(b.x + 1.6 * b.w) - X(b.x);
      const left = solo ? 0 : X(b.x) - reach, right = solo ? W : X(b.x) + reach;
      const [z0, z1] = [[left, l1], [l1, l2], [l2, right]][p.lane];
      g.globalAlpha = 0.17; g.fillStyle = col; g.fillRect(z0, 0, z1 - z0, H); g.globalAlpha = 1;
      g.lineWidth = 2 * dpr; g.setLineDash([6 * dpr, 5 * dpr]);
      g.strokeStyle = solo ? 'rgba(255,255,255,.7)' : col;
      for (const x of [l1, l2]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      g.font = `bold ${10 * dpr}px system-ui, sans-serif`;
      for (const [y, lc, label] of [
        [Y(b.y - settings.jumpT * b.w), '#38d97a', 'JUMP'],
        [Y(b.y), 'rgba(255,255,255,.55)', ''],
        [Y(b.y + settings.duckT * b.w), '#ff9f40', 'DUCK'],
      ]) {
        g.strokeStyle = lc; g.beginPath(); g.moveTo(left, y); g.lineTo(right, y); g.stroke();
        if (label) { g.fillStyle = lc; g.fillText(label, left + 6 * dpr, y - 4 * dpr); }
      }
      g.setLineDash([]);
    }

    const lm = p.lm;
    if (!lm) continue;
    const px = (q) => (1 - q.x) * W, py = (q) => q.y * H;   // mirror x to match the mirrored video
    g.strokeStyle = solo ? 'rgba(255,255,255,.9)' : col;
    g.lineWidth = 3 * dpr; g.lineCap = 'round';
    for (const [a, z] of BONES) { g.beginPath(); g.moveTo(px(lm[a]), py(lm[a])); g.lineTo(px(lm[z]), py(lm[z])); g.stroke(); }
    g.fillStyle = solo ? '#ffc531' : '#fff';
    for (const j of JOINTS) { g.beginPath(); g.arc(px(lm[j]), py(lm[j]), 3.5 * dpr, 0, Math.PI * 2); g.fill(); }
    if (!solo) {
      g.fillStyle = col; g.font = `900 ${13 * dpr}px system-ui, sans-serif`; g.textAlign = 'center';
      g.fillText(NAMES[p.i], px(lm[0]), py(lm[0]) - 22 * dpr);
      g.textAlign = 'start';
    }
    if (p.s) {   // the tracked shoulder point, coloured by what it's doing
      g.fillStyle = p.duck ? '#ff9f40' : performance.now() < p.jumpFlashUntil ? '#38d97a' : col;
      g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr;
      g.beginPath(); g.arc(X(p.s.x), Y(p.s.y), 8 * dpr, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
}
