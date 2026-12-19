// Appearance check: what a person's clothes look like, so the tracker can tell the player apart from
// someone walking past behind them even when that person lands in the same spot in the picture.
//
// Each camera frame is shrunk to a small image. For a person we sample the colours of their torso
// (between shoulders and hips) and upper legs, and sort them into a few colour bins: 8 hues × dark/light
// for colourful pixels, plus black, grey and white. Two people are compared by how much their bins
// overlap (1 = identical colours, 0 = nothing in common). Bins are coarse on purpose so the result
// survives lighting changes and movement.
const W = 128, H = 96;
const canvas = document.createElement('canvas');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d', { willReadFrequently: true });
let pixels = null;

// Call once per new camera frame.
export function grabFrame(video) {
  try {
    ctx.drawImage(video, 0, 0, W, H);
    pixels = ctx.getImageData(0, 0, W, H).data;
  } catch { pixels = null; }
}

const BINS = 19;
function bin(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), v = max / 255, s = max ? (max - min) / max : 0;
  if (v < 0.16) return 16;                               // black
  if (s < 0.22) return v < 0.62 ? 17 : 18;               // grey / white
  let h = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
  h = ((h / 6) % 1 + 1) % 1;
  return Math.floor(h * 8) * 2 + (v < 0.55 ? 0 : 1);     // 8 hues × dark/light
}

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

// lm: the person's 33 landmarks (normalised image coordinates). Returns a colour signature or null.
export function signature(lm) {
  if (!pixels) return null;
  const ls = lm[11], rs = lm[12];
  if (!ls || !rs) return null;
  const sw = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  // Hips (and knees) if the model sees them; otherwise guess from the shoulders.
  const seen = (v) => v && (v.visibility ?? 1) > 0.35;
  const lh = seen(lm[23]) ? lm[23] : { x: ls.x, y: ls.y + sw * 1.4 };
  const rh = seen(lm[24]) ? lm[24] : { x: rs.x, y: rs.y + sw * 1.4 };
  const lk = seen(lm[25]) ? lm[25] : null, rk = seen(lm[26]) ? lm[26] : null;
  const hist = new Float32Array(BINS);
  let n = 0;
  const sample = (p) => {
    const x = Math.round(p.x * (W - 1)), y = Math.round(p.y * (H - 1));
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    hist[bin(pixels[i], pixels[i + 1], pixels[i + 2])] += 1; n++;
  };
  // torso: a grid inside the shoulder–hip quad, kept away from the edges (arms, background)
  for (let v = 0.12; v < 0.95; v += 0.12) {
    const left = lerp(ls, lh, v), right = lerp(rs, rh, v);
    for (let u = 0.2; u <= 0.81; u += 0.12) sample(lerp(left, right, u));
  }
  // upper legs: a few points down each thigh
  for (const [h, k] of [[lh, lk], [rh, rk]]) if (k) for (let t = 0.15; t < 0.7; t += 0.15) sample(lerp(h, k, t));
  if (n < 12) return null;
  for (let i = 0; i < BINS; i++) hist[i] /= n;
  return hist;
}

// 1 = same colours, 0 = nothing in common.
export function similarity(a, b) {
  if (!a || !b) return 1;
  let s = 0;
  for (let i = 0; i < BINS; i++) s += Math.min(a[i], b[i]);
  return s;
}

// Let a locked signature drift slowly with the lighting while the match is confident.
export function blendSignature(target, sample, rate = 0.04) {
  for (let i = 0; i < BINS; i++) target[i] += (sample[i] - target[i]) * rate;
}
