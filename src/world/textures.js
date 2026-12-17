// Textures are drawn with the 2D canvas API at start-up, so the scenery needs no image files.
// (The characters, trains and props come from the .glb models in assets/.)
import * as THREE from 'three';
import { renderer } from './scene.js';
import { LANE_X, TRACK_W } from '../config.js';

export function canvasTex(w, h, draw, { repeat = [1, 1], wrapS = true, wrapT = true, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = wrapS ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = wrapT ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// Normal map from a painted texture: brightness is read as height, so gravel, tiles, window recesses and
// tread plates catch the light like real relief.
export function normalFrom(tex, strength = 2, invert = false) {
  const src = tex.image, w = src.width, h = src.height;
  const data = src.getContext('2d').getImageData(0, 0, w, h).data;
  const H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) H[i] = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255 * (invert ? -1 : 1);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), out = g.createImageData(w, h);
  const at = (x, y) => H[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.repeat.copy(tex.repeat); t.offset = tex.offset;   // shares the offset, so it scrolls along
  t.anisotropy = tex.anisotropy;
  return t;
}

export const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
export const lambert = std;   // older code used Lambert; everything is physically based now

const noise = (g, w, h, n, lo, hi, size = 2, tint = [0, 0, 0], alpha = 1) => {
  for (let i = 0; i < n; i++) {
    const v = (lo + Math.random() * (hi - lo)) | 0;
    g.fillStyle = `rgba(${v + tint[0]},${v + tint[1]},${v + tint[2]},${alpha})`;
    const s = size * (0.5 + Math.random());
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
};

// Gravel bed with wooden sleepers under each lane. One tile = 4 world units; scrolling offset.y moves it.
// The steel rails are real 3D bars (see environment.js), so they're not painted here.
export const trackTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#6f675e'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 26000, 70, 150, 3, [6, 0, -8]);
  noise(g, w, h, 5000, 30, 60, 3);
  // Facets and occlusion on crushed basalt, baked once into the ballast tile.
  for (let i=0;i<9500;i++) {
    const x=Math.random()*w, y=Math.random()*h, r=2+Math.random()*6;
    g.save(); g.translate(x,y); g.rotate(Math.random()*Math.PI);
    g.fillStyle='#27263485'; g.fillRect(-r,-r*.45,r*2,r*1.25);
    g.fillStyle=['#676673','#958878','#625e60','#847e7c','#54545b'][i%5];
    g.beginPath(); g.moveTo(-r,0); g.lineTo(-r*.4,-r*.75); g.lineTo(r*.85,-r*.4);
    g.lineTo(r,r*.2); g.lineTo(0,r*.6); g.fill();
    g.fillStyle='#fff2d936'; g.beginPath(); g.moveTo(-r,0); g.lineTo(-r*.4,-r*.75);
    g.lineTo(r*.85,-r*.4); g.lineTo(0,0); g.fill(); g.restore();
  }
  const px = (x) => (x + TRACK_W / 2) / TRACK_W * w;
  for (const lx of LANE_X) {
    const cx = px(lx);
    for (let y = 10; y < h; y += 128) {
      // sleeper with shadow and wood grain
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(cx - 118, y + 6, 240, 46);
      const wood = g.createLinearGradient(0, y, 0, y + 44);
      wood.addColorStop(0, '#7a5a40'); wood.addColorStop(1, '#4e3826');
      g.fillStyle = wood; g.fillRect(cx - 120, y, 240, 44);
      g.strokeStyle = 'rgba(30,18,10,.35)'; g.lineWidth = 1;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(cx - 118, y + 5 + k * 7); g.lineTo(cx + 118, y + 4 + k * 7 + Math.random() * 3); g.stroke(); }
      g.fillStyle='#d39a63'; g.fillRect(cx-119,y,238,2);
      for(let i=0;i<34;i++){
        const start=cx-114+Math.random()*170, v=y+3+Math.random()*38;
        g.strokeStyle=i%3?'#240f0a50':'#ffcf893d';
        g.beginPath(); g.moveTo(start,v); g.quadraticCurveTo(start+23,v-3,start+52,v+1); g.stroke();
      }
      g.fillStyle = '#2d2d30';                                   // rail clips
      for (const off of [-.55,.55]) {
        const x=px(lx+off);
        g.fillStyle='#353338'; g.fillRect(x-22,y+7,44,30);
        g.fillStyle='#81634b'; g.fillRect(x-21,y+8,42,25);
        for(const dx of [-16,16]) {
          g.fillStyle='#332d2a'; g.fillRect(x+dx-4,y+19,9,10);
          g.fillStyle='#c4b199'; g.fillRect(x+dx-4,y+18,8,7);
        }
      }
    }
    // darker oily stripe where the rails are
    for (const off of [-0.55, 0.55]) { g.fillStyle = 'rgba(40,30,25,.25)'; g.fillRect(px(lx + off) - 16, 0, 32, h); }
  }
}, { repeat: [1, 50], wrapS: false });

export const platformTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#aaa69e'; g.fillRect(0, 0, w, h);
  // Uneven concrete pavers, chipped joints, aggregate and occasional hairline cracks.
  noise(g, w, h, 9000, 120, 195, 2, [2, 0, -3]);
  for (let y = 0; y <= h; y += 64) {
    g.strokeStyle = 'rgba(44,42,40,.32)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    const stagger = (Math.floor(y / 64) % 2) * 32;
    for (let x = stagger; x <= w; x += 64) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, Math.min(h, y + 64)); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 3, y + 3); g.lineTo(x + 60, y + 3); g.stroke();
    }
  }
  g.strokeStyle = 'rgba(55,48,43,.38)'; g.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5 + Math.random() * 12, y + 4 + Math.random() * 15); g.lineTo(x + 3, y + 18 + Math.random() * 16); g.stroke();
  }
  for (let k = 0; k < 5; k++) {                                                     // old stains and gum
    const sx = Math.random() * w, sy = Math.random() * h, r = 8 + Math.random() * 26;
    const st = g.createRadialGradient(sx, sy, 0, sx, sy, r);
    st.addColorStop(0, 'rgba(70,62,55,.18)'); st.addColorStop(1, 'rgba(70,62,55,0)');
    g.fillStyle = st; g.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
}, { repeat: [1, 60] });

export const tactileTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h);
  g.fillStyle='#322f31'; g.fillRect(0,0,8,h); g.fillRect(w-8,0,8,h);
  g.fillStyle='#fff2a9'; g.fillRect(9,0,2,h); g.fillRect(w-11,0,2,h);
  g.fillStyle = '#d9a91c';
  for (let x = 16; x < w-8; x += 16) for (let y = 8; y < h; y += 16) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
}, { repeat: [1, 120] });

export const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#5d7a46'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 30000, 60, 120, 3, [-10, 15, -30], 0.6);
  noise(g, w, h, 3000, 120, 170, 2, [-20, 10, -50], 0.5);
}, { repeat: [40, 30] });

// Building facades: a wall colour with rows of windows (some lit, some with blinds).
const facadeCache = new Map();
export function facadeTex(wall, cols, rows) {
  const key = wall + cols + 'x' + rows;
  if (facadeCache.has(key)) return facadeCache.get(key);
  const t = canvasTex(cols * 64, rows * 72, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    noise(g, w, h, w * h / 30, 0, 40, 2, [0, 0, 0], 0.06);
    // Fine masonry lines and subtle mortar variation give the painted city walls real surface scale.
    g.strokeStyle = 'rgba(35,29,27,.16)'; g.lineWidth = 1;
    for (let y = 0; y < h; y += 24) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      const shift = (Math.floor(y / 24) % 2) * 24;
      for (let x = shift; x < w; x += 48) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24); g.stroke(); }
    }
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const x = c * 64 + 12, y = r * 72 + 14;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 3, y - 3, 46, 50);           // frame shadow
      g.fillStyle = '#e9e4da'; g.fillRect(x - 2, y + 44, 44, 5);                   // sill
      const glass = g.createLinearGradient(x, y, x + 40, y + 44);
      const lit = Math.random() < 0.12;
      glass.addColorStop(0, lit ? '#ffe7a8' : '#8fb4d6'); glass.addColorStop(0.55, lit ? '#f4c86a' : '#36506d'); glass.addColorStop(1, lit ? '#e0a94a' : '#1f3148');
      g.fillStyle = glass; g.fillRect(x, y, 40, 44);
      if (Math.random() < 0.3) { g.fillStyle = 'rgba(240,235,220,.85)'; g.fillRect(x, y, 40, 10 + Math.random() * 26); }   // blinds
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 4, y + 3, 6, 38);
      g.fillStyle='rgba(210,241,255,.19)'; g.beginPath(); g.moveTo(x,y+22); g.lineTo(x+28,y);
      g.lineTo(x+40,y); g.lineTo(x+40,y+4); g.lineTo(x,y+35); g.fill();
      g.fillStyle = '#d8d2c6'; g.fillRect(x + 19, y, 2, 44);                      // mullion
      const drip = g.createLinearGradient(0, y + 49, 0, y + 72);                    // rain streaks under the sill
      drip.addColorStop(0, 'rgba(40,35,30,.22)'); drip.addColorStop(1, 'rgba(40,35,30,0)');
      g.fillStyle = drip; g.fillRect(x + 2 + Math.random() * 8, y + 49, 24 + Math.random() * 10, 23);
    }
    const base = g.createLinearGradient(0, h * 0.82, 0, h);                         // grime rising from the street
    base.addColorStop(0, 'rgba(50,42,35,0)'); base.addColorStop(1, 'rgba(50,42,35,.28)');
    g.fillStyle = base; g.fillRect(0, 0, w, h);
  });
  facadeCache.set(key, t);
  return t;
}

// Ramp surface: grippy metal plate with yellow/black hazard chevrons pointing up the slope.
export const rampTopTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#5c636b'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.08)';
  for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 8; x < w; x += 16) g.fillRect(x, y, 9, 3);   // tread plate
  g.fillStyle = '#ffc531';
  for (let y = 40; y < h; y += 120) {
    g.beginPath(); g.moveTo(40, y + 50); g.lineTo(w / 2, y); g.lineTo(w - 40, y + 50); g.lineTo(w - 40, y + 80); g.lineTo(w / 2, y + 30); g.lineTo(40, y + 80); g.fill();
  }
  g.strokeStyle = 'rgba(220,225,230,.25)'; g.lineWidth = 1;                         // scuffs from a thousand sneakers
  for (let k = 0; k < 60; k++) { const sx = 30 + Math.random() * (w - 60), sy = Math.random() * h; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (Math.random() - 0.5) * 30, sy + Math.random() * 40); g.stroke(); }
  for (const x of [0, w - 18]) {
    for (let y = 0; y < h; y += 40) { g.fillStyle = '#ffc531'; g.fillRect(x, y, 18, 20); g.fillStyle = '#1a1a1a'; g.fillRect(x, y + 20, 18, 20); }
  }
}, { wrapS: false });

export const rampSideTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#4a5058'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2f3339'; g.lineWidth = 6;
  for (let x = -h; x < w; x += 48) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }   // truss
  g.fillStyle = '#8a929c';
  for (let x = 10; x < w; x += 32) { g.beginPath(); g.arc(x, 8, 3, 0, 7); g.fill(); g.beginPath(); g.arc(x, h - 8, 3, 0, 7); g.fill(); }
});

export const gateTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#ffc531'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#161616';
  for (let x = -h; x < w + h; x += 64) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 32, 0); g.lineTo(x - 10, 46); g.lineTo(x - 42, 46); g.fill();
    g.beginPath(); g.moveTo(x, h - 46); g.lineTo(x + 32, h - 46); g.lineTo(x - 10, h); g.lineTo(x - 42, h); g.fill();
  }
  g.fillStyle = '#161616'; g.fillRect(0, 58, w, h - 116);
  g.fillStyle = '#ffc531'; g.font = 'bold 92px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('▼ DUCK ▼', w / 2, h / 2 + 4);
}, { wrapS: false, wrapT: false });

// Distant city skyline painted as a hazy silhouette strip.
export const skylineTex = canvasTex(2048, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  for (const [col, base, max] of [['#d8bfa6', 0.35, 0.95], ['#b9a495', 0.15, 0.7]]) {
    g.fillStyle = col;
    let x = 0;
    while (x < w) {
      const bw = 30 + Math.random() * 90, bh = h * (base + Math.random() * (max - base));
      g.fillRect(x, h - bh, bw, bh);
      if (Math.random() < 0.25) g.fillRect(x + bw / 2 - 3, h - bh - 30, 6, 30);
      x += bw + Math.random() * 10;
    }
  }
}, { wrapT: false });
