// Particles: coin sparkles, running dust, landing puffs, jetpack flames, crash bursts.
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
  shield(x, y, z) {
    for (let k = 0; k < 50; k++) emit(glowPool, x, y, z, r(12), r(10), r(10), 0x7cc8ff, 0.28, 0.7, 2);
  },
};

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
}
