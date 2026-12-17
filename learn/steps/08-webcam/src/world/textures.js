// Textures are drawn with the 2D canvas API at start-up, so the game needs no image files.
import * as THREE from 'three';
import { renderer } from './scene.js';
import { LANE_X, TRACK_W } from '../config.js';

export function canvasTex(w, h, draw, { repeat = [1, 1], wrapS = true, wrapT = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = wrapS ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = wrapT ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

export const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// Gravel + sleepers + rails for three lanes. One tile = 4 world units; it repeats 50 times along the track.
// Scrolling this texture (offset.y) is what makes the ground look like it's moving.
export const trackTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#7d7266'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4500; i++) {
    const v = (95 + Math.random() * 70) | 0;
    g.fillStyle = `rgb(${v},${v - 8},${v - 18})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  const px = (x) => (x + TRACK_W / 2) / TRACK_W * w;
  for (const lx of LANE_X) {
    const cx = px(lx);
    g.fillStyle = '#5b3f2a';
    for (let y = 6; y < h; y += 64) g.fillRect(cx - 54, y, 108, 22);
    for (const off of [-0.55, 0.55]) {
      const rx = px(lx + off);
      g.fillStyle = '#8e949c'; g.fillRect(rx - 5, 0, 10, h);
      g.fillStyle = '#e8edf3'; g.fillRect(rx - 3, 0, 3, h);
    }
  }
}, { repeat: [1, 50], wrapS: false });

export const windowTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a4d63';
  g.fillRect(10, 12, 18, 22); g.fillRect(36, 12, 18, 22);
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillRect(12, 14, 6, 18); g.fillRect(38, 14, 6, 18);
});

export const stripeTex = canvasTex(128, 32, (g, w, h) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e8343a'; g.fillRect(i * 16, 0, 16, h); }
});

export const gateTex = canvasTex(256, 144, (g, w, h) => {
  g.fillStyle = '#ffc531'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#161616';
  for (let x = -h; x < w + h; x += 40) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 20, 0); g.lineTo(x + 20 - 26, 26); g.lineTo(x - 26, 26); g.fill();
    g.beginPath(); g.moveTo(x, h - 26); g.lineTo(x + 20, h - 26); g.lineTo(x + 20 - 26, h); g.lineTo(x - 26, h); g.fill();
  }
  g.fillStyle = '#161616'; g.fillRect(0, 34, w, h - 68);
  g.fillStyle = '#ffc531'; g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('▼ DUCK ▼', w / 2, h / 2 + 2);
}, { wrapS: false, wrapT: false });

// Train materials are cached per colour + length (the side texture repeats once per 4 units of length).
const trainMatCache = new Map();
export function trainMaterials(color, len) {
  const key = color + '|' + len;
  if (trainMatCache.has(key)) return trainMatCache.get(key);
  const side = canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 118, w, 10);
    g.fillStyle = '#2b2f36'; g.fillRect(0, 160, w, 32);
    g.fillStyle = '#1d2b3b';
    for (let x = 14; x < w; x += 64) { g.beginPath(); g.roundRect(x, 34, 40, 60, 8); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.18)';
    for (let x = 14; x < w; x += 64) g.fillRect(x + 6, 40, 8, 48);
  }, { repeat: [len / 4, 1] });
  const front = canvasTex(128, 192, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d2b3b'; g.beginPath(); g.roundRect(12, 22, 104, 66, 10); g.fill();
    g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(20, 28, 14, 54);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 118, w, 10);
    g.fillStyle = '#fff3a0';
    g.beginPath(); g.arc(30, 145, 11, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(98, 145, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2b2f36'; g.fillRect(0, 166, w, 26);
  }, { wrapS: false, wrapT: false });
  const sideMat = lambert(0xffffff, { map: side }), frontMat = lambert(0xffffff, { map: front }), top = lambert(0x6c737c);
  // BoxGeometry face order: +x, -x, +y, -y, +z (faces the player), -z
  const mats = [sideMat, sideMat, top, top, frontMat, frontMat];
  trainMatCache.set(key, mats);
  return mats;
}
