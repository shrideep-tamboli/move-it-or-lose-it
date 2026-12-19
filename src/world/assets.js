// Loads the 3D models (assets/*.glb) once at start-up and turns them into ready-to-clone templates.
//   characters.glb : the four runners (Mia, Dex, Kai, Zip), coloured, with baked shading
//   kit.glb        : trains, hurdles, roadblock, coin, power-ups and props
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { CHARACTERS } from '../config.js';
import { addEyes, EYE_SPOTS } from './eyes.js';
import { painterlyMaterial, paintSkin } from './painterly.js';
import { rigRunner } from './rig.js';

export const assets = { characters: {}, kit: {}, portraits: {}, icons: {} };

const RUNNER_HEIGHT = 1.78;
let kitPaint = null;

function loadGLB(url, onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return new Promise((resolve, reject) => loader.load(url, resolve, onProgress, reject));
}

function enableShadows(obj, cast = true, receive = true) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
}

// A character template: facing -z (away from the camera), feet on y = 0, centred, RUNNER_HEIGHT tall.
// Smooth out the lumps that decimation left on faces and hands (Taubin smoothing keeps the volume),
// and soften the baked shadow on skin so creases don't pool dark around the eyes.
function smoothSkin(mesh, iterations = 2) {   // light: removes decimation lumps, keeps the crisp planes
  const g = mesh.geometry, idx = g.index;
  if (!idx) return;
  // The models are stored compressed (small integers); work in full floats.
  for (const name of ['position', 'normal', 'color']) {
    const a = g.attributes[name];
    if (!a || a.array instanceof Float32Array) continue;
    const f = new Float32Array(a.count * a.itemSize);
    const get = [a.getX, a.getY, a.getZ, a.getW];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = get[k].call(a, i);
    g.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
  }
  const pos = g.attributes.position;
  const n = pos.count, nb = Array.from({ length: n }, () => new Set());
  const I = idx.array;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    nb[a].add(b); nb[a].add(c); nb[b].add(a); nb[b].add(c); nb[c].add(a); nb[c].add(b);
  }
  // keep open edges (where the head meets hair or the neck) still, so no gaps appear
  const edgeCount = new Map();
  for (let t = 0; t < I.length; t += 3) for (const [u, v] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) {
    const k = u < v ? u * n + v : v * n + u; edgeCount.set(k, (edgeCount.get(k) || 0) + 1);
  }
  const fixed = new Uint8Array(n);
  for (const [k, c] of edgeCount) if (c === 1) { fixed[Math.floor(k / n)] = 1; fixed[k % n] = 1; }
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); }
  const step = (f) => {
    const Q = P.slice();
    for (let i = 0; i < n; i++) {
      if (fixed[i] || !nb[i].size) continue;
      let x = 0, y = 0, z = 0;
      for (const j of nb[i]) { x += Q[j * 3]; y += Q[j * 3 + 1]; z += Q[j * 3 + 2]; }
      const k = nb[i].size;
      P[i * 3] += f * (x / k - Q[i * 3]); P[i * 3 + 1] += f * (y / k - Q[i * 3 + 1]); P[i * 3 + 2] += f * (z / k - Q[i * 3 + 2]);
    }
  };
  for (let it = 0; it < iterations; it++) { step(0.5); step(-0.53); }
  for (let i = 0; i < n; i++) pos.setXYZ(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

function prepareCharacter(group, name) {
  group.updateMatrixWorld(true);
  const skins = [];
  group.traverse((o) => { if (o.isMesh && o.material.name?.startsWith('skin_')) skins.push(o); });
  for (const o of skins) smoothSkin(o);
  // the head is the highest skin part; its colour gets painted around the eyes, nose and cheeks
  const cy = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).y;
  const head = skins.slice().sort((a, b) => cy(b) - cy(a))[0];
  const spots = EYE_SPOTS[name]?.spots;
  for (const o of skins) {
    const eyes = o === head && spots ? spots.map(s => o.worldToLocal(new THREE.Vector3(...s.pos)).toArray()) : null;
    paintSkin(o, eyes);
  }
  addEyes(group, name);
  // Painterly shading on everything the character wears, not just the face, so it all reads as one painting.
  group.traverse((o) => {
    if (!o.isMesh || o.material.map) return;   // the eye decals keep their own material
    const isSkin = skins.includes(o);
    o.userData.skin = isSkin;   // rig.js keeps skin parts (hands) out of the leg weights
    // separate eye-socket parts (Zip) take the head's skin colour so only the painted eye shows
    if (o.material.name?.startsWith('eye_') && head) o.material = head.material;
    o.material = painterlyMaterial(o.material, { skin: isSkin || o.material === head?.material });
  });
  enableShadows(group, true, false);
  const holder = new THREE.Group();
  group.position.set(0, 0, 0);
  group.rotation.set(0, Math.PI / 2, 0);    // the model looks along +x; turn it to look along -z
  holder.add(group);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  const s = RUNNER_HEIGHT / (box.max.y - box.min.y);
  group.scale.setScalar(s);
  holder.updateMatrixWorld(true);
  box.setFromObject(holder);
  const c = box.getCenter(new THREE.Vector3());
  group.position.set(-c.x, -box.min.y, -c.z);
  rigRunner(holder);   // leg, spine and arm bones so the body can run (world/rig.js)
  return holder;
}

// Kit items: centred, base on y = 0. Small props face +x in the file, so they're turned to face the camera.
function prepareKit(mesh) {
  const holder = new THREE.Group();
  mesh.position.set(0, 0, 0);
  if (!mesh.name.startsWith('train')) mesh.rotation.y = -Math.PI / 2;
  holder.add(mesh);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  holder.userData.size = box.getSize(new THREE.Vector3());
  enableShadows(holder);
  // Glossy clearcoat over the painted kit (train livery, coin, props), like toy-grade lacquer.
  mesh.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!kitPaint) {
      kitPaint = new THREE.MeshPhysicalMaterial({
        map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap,
        roughness: m.roughness, metalness: m.metalness, clearcoat: 0.35, clearcoatRoughness: 0.3,
        envMapIntensity: 1.1,
      });
      kitPaint.normalScale.copy(m.normalScale);
    }
    o.material = kitPaint;
  });
  return holder;
}

// Clone a kit item scaled so that its height (or width/length) matches the size wanted.
export function kitClone(name, { height, width, length } = {}) {
  const t = assets.kit[name];
  const obj = t.clone();
  const sz = t.userData.size;
  const s = height ? height / sz.y : width ? width / sz.x : 1;
  obj.scale.set(s, s, length ? length / sz.z : s);
  return obj;
}

export function characterClone(name) {
  // SkeletonUtils.clone gives each copy its own leg bones, so two runners can stride independently.
  return cloneSkinned(assets.characters[name] || Object.values(assets.characters)[0]);
}

export async function loadAssets(onProgress = () => {}) {
  const parts = { chars: 0, kit: 0 };
  const report = () => onProgress((parts.chars * 0.3 + parts.kit * 0.7));
  const track = (key) => (e) => { if (e.total) { parts[key] = e.loaded / e.total; report(); } };
  const [chars, kit] = await Promise.all([
    loadGLB('assets/characters.glb', track('chars')),
    loadGLB('assets/kit.glb', track('kit')),
  ]);
  for (const c of CHARACTERS) {
    const g = chars.scene.getObjectByName(c.id);
    if (g) assets.characters[c.id] = prepareCharacter(g, c.id);
  }
  for (const m of [...kit.scene.children]) assets.kit[m.name] = prepareKit(m);
  makePortraits();
}

// Small head-and-shoulders pictures for the character picker, drawn once with a separate tiny renderer.
function makePortraits() {
  const W = 160, H = 180;
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return; }
  r.setSize(W, H);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x6a5a4a, 1.6));
  const key = new THREE.DirectionalLight(0xfff0dd, 3.2); key.position.set(1.5, 2.5, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc8ff, 2.0); rim.position.set(-2, 1.5, -2); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 20);
  for (const [name, tpl] of Object.entries(assets.characters)) {
    const c = cloneSkinned(tpl);
    c.rotation.y = Math.PI * 0.88;            // turned to face the camera, slightly to one side
    scene.add(c);
    cam.position.set(0, 1.42, 2.3);
    cam.lookAt(0, 1.28, 0);
    r.render(scene, cam);
    assets.portraits[name] = r.domElement.toDataURL('image/png');
    scene.remove(c);
  }
  // Power-up icons for the HUD, rendered from the same kit models you collect in the game.
  const ICON = { magnet: 'magnet', sneakers: 'sneaker', jetpack: 'jetpack', board: 'hoverboard', star: 'star' };
  r.setSize(96, 96);
  cam.aspect = 1; cam.fov = 30; cam.updateProjectionMatrix();
  for (const [kind, name] of Object.entries(ICON)) {
    if (!assets.kit[name]) continue;
    const it = kitClone(name, { height: 1 });
    it.rotation.y = 0.5;
    if (kind === 'board') it.rotation.x = 0.5;
    scene.add(it);
    const b = new THREE.Box3().setFromObject(it), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()).length();
    cam.position.set(c.x, c.y + size * 0.25, c.z + size * 1.9);
    cam.lookAt(c);
    r.render(scene, cam);
    assets.icons[kind] = r.domElement.toDataURL('image/png');
    scene.remove(it);
  }
  r.dispose();
  r.forceContextLoss?.();
}
