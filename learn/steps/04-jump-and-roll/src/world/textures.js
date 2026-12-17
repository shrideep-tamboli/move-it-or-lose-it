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


// (Obstacle and train textures are added in step 5.)
