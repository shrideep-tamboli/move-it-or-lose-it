// Particles: coin sparkles, running dust, landing puffs, jetpack flames, crash bursts, hoverboard debris.
// One pool of points drawn with a tiny shader (soft round dots that fade out).
import * as THREE from 'three';
import { scene } from './scene.js';

const MAX = 1500;
const pos = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3);
const alpha = new Float32Array(MAX), size = new Float32Array(MAX), life = new Float32Array(MAX), maxLife = new Float32Array(MAX), grav = new Float32Array(MAX);
let next = 0;

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));

function makeMat(blending) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending,
    uniforms: { scale: { value: 420 } },
    vertexShader: `
      attribute float alpha; attribute float size; varying float vA; varying vec3 vC; uniform float scale;
      void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA; varying vec3 vC;
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC, vA * soft); }`,
    vertexColors: true,
  });
}
// Two layers share the same buffers' shape: glowy (additive) and dusty (normal blending).
const glow = new THREE.Points(geo, makeMat(THREE.AdditiveBlending));
glow.frustumCulled = false;
glow.renderOrder = 5;
scene.add(glow);

// Additive and normal particles live in separate pools so each draws with the right blending.
const dustPool = makePool(THREE.NormalBlending, 700);
function makePool(blending, max) {
  const p = {
    max, next: 0,
    pos: new Float32Array(max * 3), vel: new Float32Array(max * 3), col: new Float32Array(max * 3),
    alpha: new Float32Array(max), size: new Float32Array(max), life: new Float32Array(max), maxLife: new Float32Array(max), grav: new Float32Array(max),
  };
  p.geo = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['color', 3], ['alpha', 1], ['size', 1]]) {
    const arr = k === 'position' ? p.pos : k === 'color' ? p.col : p[k];
    p.geo.setAttribute(k, new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage));
  }
  p.points = new THREE.Points(p.geo, makeMat(blending));
  p.points.frustumCulled = false;
  p.points.renderOrder = 4;
  scene.add(p.points);
  return p;
}
const glowPool = { max: MAX, next: 0, pos, vel, col, alpha, size, life, maxLife, grav, geo, points: glow };

const tmpC = new THREE.Color();
function emit(pool, x, y, z, vx, vy, vz, color, sz, t, g = 0) {
  const i = pool.next; pool.next = (pool.next + 1) % pool.max;
  pool.pos.set([x, y, z], i * 3); pool.vel.set([vx, vy, vz], i * 3);
  tmpC.set(color); pool.col.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
  pool.size[i] = sz; pool.life[i] = t; pool.maxLife[i] = t; pool.grav[i] = g; pool.alpha[i] = 1;
}
const r = (a) => (Math.random() - 0.5) * a;

export const fx = {
  coin(x, y, z) {
    for (let k = 0; k < 10; k++) emit(glowPool, x, y, z, r(4), r(4) + 1.5, r(3), Math.random() < 0.5 ? 0xffd34a : 0xfff3b0, 0.18, 0.45, 4);
  },
  power(x, y, z, color) {
    for (let k = 0; k < 40; k++) emit(glowPool, x, y, z, r(8), r(8) + 2, r(6), color, 0.3, 0.8, 3);
  },
  dust(x, y, z, n = 2, strength = 1) {
    for (let k = 0; k < n; k++) emit(dustPool, x + r(0.5), y + 0.08, z + r(0.3), r(1.5) * strength, (0.6 + Math.random()) * strength, 1 + Math.random() * 2, 0xcbbfae, 0.35 + Math.random() * 0.25, 0.55, -1);
  },
  land(x, y, z) { this.dust(x, y, z, 14, 2); },
  flame(x, y, z) {
    emit(glowPool, x + r(0.12), y, z, r(0.6), -5 - Math.random() * 3, 2, Math.random() < 0.5 ? 0xff7a1a : 0xffd04a, 0.3, 0.22);
    if (Math.random() < 0.4) emit(dustPool, x + r(0.2), y - 0.3, z + 0.2, r(0.8), -2, 3, 0x9a9aa0, 0.45, 0.6, -0.5);
  },
  crash(x, y, z) {
    for (let k = 0; k < 30; k++) emit(glowPool, x, y, z, r(10), r(8) + 3, r(8), Math.random() < 0.5 ? 0xffffff : 0xffd34a, 0.22, 0.6, 9);
    this.dust(x, y - 0.8, z, 20, 3);
  },
  // The hoverboard takes a hit: it bursts into tumbling chunks with a flash and a shockwave ring at the feet.
  // `speed` = how fast the runner is going: the pieces carry that momentum, so they tumble alongside.
  boardSmash(x, y, z, speed = 0) {
    for (let k = 0; k < 70; k++) emit(glowPool, x, y + 0.3, z, r(14), r(9) + 3, r(12), k % 3 ? 0x7cc8ff : 0xffffff, 0.3, 0.6, 6);
    for (let k = 0; k < CHUNKS / 2; k++) chunk(x + r(0.6), y + 0.25, z + r(1.2), speed);
    ring(x, y + 0.05, z);
    this.dust(x, y, z, 16, 2.5);
  },
};

// ---- hoverboard debris: little solid pieces that fly off, tumble, fall and shrink away ----
const CHUNKS = 28;
const chunkGeo = new THREE.BoxGeometry(1, 1, 1);
const chunkMats = [0x3aa4ff, 0x1d5fbf, 0xffd23a, 0xf4f8ff].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.4 }));
const chunks = [];
let nextChunk = 0;
function chunk(x, y, z, speed) {
  if (!chunks.length) for (let i = 0; i < CHUNKS; i++) {
    const m = new THREE.Mesh(chunkGeo, chunkMats[i % chunkMats.length]);
    m.visible = false; m.castShadow = true;
    m.userData = { vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, size: 1, floor: 0 };
    scene.add(m); chunks.push(m);
  }
  const m = chunks[nextChunk]; nextChunk = (nextChunk + 1) % CHUNKS;
  const u = m.userData;
  u.size = 0.12 + Math.random() * 0.18;
  m.scale.set(u.size * (1 + Math.random() * 1.5), u.size * 0.5, u.size);
  m.position.set(x, y, z);
  u.floor = y - 0.25;                     // bounce on whatever the board was over (track or roof)
  u.vel.set(r(9), 3 + Math.random() * 5, r(7) - speed * (0.55 + Math.random() * 0.35));
  u.spin.set(r(24), r(24), r(24));
  u.life = 0.8 + Math.random() * 0.5;
  m.visible = true;
}
const shock = new THREE.Mesh(
  new THREE.RingGeometry(0.75, 1, 40),
  new THREE.MeshBasicMaterial({ color: 0x9ad4ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
);
shock.rotation.x = -Math.PI / 2;
shock.visible = false;
shock.renderOrder = 5;
scene.add(shock);
let shockT = 0;
function ring(x, y, z) { shock.position.set(x, y, z); shockT = 0.45; shock.visible = true; }

function stepDebris(dt, dz) {
  for (const m of chunks) {
    const u = m.userData;
    if (!m.visible) continue;
    u.life -= dt;
    if (u.life <= 0) { m.visible = false; continue; }
    u.vel.y -= 20 * dt;
    m.position.addScaledVector(u.vel, dt);
    m.position.z += dz;
    if (m.position.y < u.floor + u.size * 0.3) { m.position.y = u.floor + u.size * 0.3; u.vel.y *= -0.35; u.vel.x *= 0.6; u.vel.z *= 0.75; }
    m.rotation.x += u.spin.x * dt; m.rotation.y += u.spin.y * dt; m.rotation.z += u.spin.z * dt;
    if (u.life < 0.3) m.scale.multiplyScalar(Math.max(0, 1 - dt * 8));
  }
  if (shockT > 0) {
    shockT -= dt;
    const t = 1 - Math.max(0, shockT) / 0.45;
    shock.scale.setScalar(0.4 + t * 3.2);
    shock.material.opacity = 0.9 * (1 - t);
    if (shockT <= 0) shock.visible = false;
  }
}

function step(pool, dt, dz) {
  for (let i = 0; i < pool.max; i++) {
    if (pool.life[i] <= 0) { pool.alpha[i] = 0; continue; }
    pool.life[i] -= dt;
    pool.vel[i * 3 + 1] -= pool.grav[i] * dt;
    pool.pos[i * 3] += pool.vel[i * 3] * dt;
    pool.pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt;
    pool.pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt + dz;
    const t = Math.max(0, pool.life[i] / pool.maxLife[i]);
    pool.alpha[i] = t * (pool === dustPool ? 0.55 : 1);
  }
  for (const k of ['position', 'color', 'alpha', 'size']) pool.geo.attributes[k].needsUpdate = true;
}

// dz = how far the world scrolled this frame, so particles stay put on the ground.
export function updateEffects(dt, dz) {
  step(glowPool, dt, dz);
  step(dustPool, dt, dz);
  stepDebris(dt, dz);
}
