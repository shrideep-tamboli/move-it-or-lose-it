// The scenery: track with real rails, platforms, buildings, trees, overhead gantries, lamps, props, clouds.
// The runner never actually moves forward — the world scrolls towards the camera instead.
import * as THREE from 'three';
import { scene } from './scene.js';
import { std, trackTex, platformTex, tactileTex, grassTex, facadeTex, skylineTex, normalFrom } from './textures.js';
import { kitClone, assets } from './assets.js';
import { TRACK_W, SCENERY_SPAN, LANE_X } from '../config.js';
import { rand, pick } from '../utils.js';

let trackNormal, platformNormal, tactileNormal;
const facadeMats = new Map();
function facadeMat(wall, cols, rows) {   // facade colour + normal map, cached
  const key = wall + cols + 'x' + rows;
  if (!facadeMats.has(key)) { const map = facadeTex(wall, cols, rows); facadeMats.set(key, std(0xffffff, { map, normalMap: normalFrom(map, 2.2), roughness: 0.75 })); }
  return facadeMats.get(key);
}
const scenery = [];          // moved each frame and recycled when it passes the camera
const scrollTex = [];        // textures that slide along with the ground: [texture, world units per tile]
const clouds = [];

const WALLS = ['#b8644a', '#e4d6bd', '#9ea7ae', '#c98a5a', '#7f93a8', '#d6b25e', '#a9b79a', '#c7b3a3', '#8c6f62'];
const ROOFS = [0x4b4f55, 0x5b4a42, 0x3f4a52];
const steel = std(0x8d959e, { metalness: 0.85, roughness: 0.35 });
const darkSteel = std(0x4a5058, { metalness: 0.6, roughness: 0.5 });
// Rails: polished on top by the wheels, brushed along their length (anisotropic highlight).
const railMat = new THREE.MeshPhysicalMaterial({ color: 0xa9b0b7, metalness: 0.85, roughness: 0.32, anisotropy: 0.5, anisotropyRotation: Math.PI / 2, envMapIntensity: 0.6 });
const lampGlow = std(0xfff3c4, { emissive: 0xffe9a0, emissiveIntensity: 1.4 });
const trunkMat = std(0x6b4a33);
const leafMats = [0x4f8a3c, 0x5f9b45, 0x3f7a3a, 0x6aa04c].map(c => std(c, { roughness: 0.9, flatShading: true }));
const roofMats = ROOFS.map(c => std(c));
const acMat = std(0xc9ccd0, { roughness: 0.6 });

const G = {
  pole: new THREE.CylinderGeometry(0.09, 0.12, 4.8, 10),
  lampHead: new THREE.BoxGeometry(0.8, 0.14, 0.32),
  lampArm: new THREE.BoxGeometry(0.7, 0.06, 0.06),
  trunk: new THREE.CylinderGeometry(0.14, 0.22, 2.2, 7),
  leaf: new THREE.IcosahedronGeometry(1, 1),
  gantryPost: new THREE.BoxGeometry(0.35, 11.6, 0.35),
  ac: new THREE.BoxGeometry(1.4, 0.8, 1.1),
  tank: new THREE.CylinderGeometry(0.9, 0.9, 1.6, 12),
};

function add(obj, recycle = true) {
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(obj);
  if (recycle) scenery.push(obj);
  return obj;
}

export function buildEnvironment(offsets) {
  trackNormal = normalFrom(trackTex, 1.65);
  platformNormal = normalFrom(platformTex, 2);
  tactileNormal = normalFrom(tactileTex, 3);
  const field = new THREE.Mesh(new THREE.PlaneGeometry(800, 600), std(0xffffff, { map: grassTex, normalMap: normalFrom(grassTex, 3) }));
  field.rotation.x = -Math.PI / 2;
  field.position.set(0, -0.03, -150);
  field.receiveShadow = true;
  scene.add(field);
  scrollTex.push([grassTex, 20]);   // one grass tile = 20 units; keeps it in step with everything else

  // distant skyline + clouds (not recycled; far enough to look still)
  const skyline = new THREE.Mesh(new THREE.PlaneGeometry(1400, 120), new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, fog: false, depthWrite: false }));
  skylineTex.repeat.set(3, 1);
  skyline.position.set(0, 40, -330);
  scene.add(skyline);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffd9b8, emissiveIntensity: 0.45, fog: false, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const p = new THREE.Mesh(G.leaf, cloudMat);
      p.scale.set(rand(6, 11), rand(3, 5), rand(5, 8));
      p.position.set(k * rand(6, 9) - 16, rand(-1, 2), rand(-3, 3));
      c.add(p);
    }
    c.position.set(rand(-260, 260), rand(55, 95), rand(-320, -120));
    scene.add(c);
    clouds.push(c);
  }
  offsets.forEach(buildTrack);
}

// One complete track with its own platforms and town, centred at x = ox.
function buildTrack(ox) {
  const track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W, 200), std(0xffffff, { map: trackTex, normalMap: trackNormal, normalScale: new THREE.Vector2(.85, .85), roughness: 0.92 }));
  track.rotation.x = -Math.PI / 2;
  track.position.set(ox, 0.005, -90);
  track.receiveShadow = true;
  scene.add(track);
  if (!scrollTex.some(([t]) => t === trackTex)) scrollTex.push([trackTex, 4]);

  // steel rails: uniform along the track, so they never need to move
  const railGeo = new THREE.BoxGeometry(0.09, 0.16, 220);
  const baseGeo = new THREE.BoxGeometry(0.2, 0.04, 220);
  for (const lx of LANE_X) for (const off of [-0.55, 0.55]) {
    const rail = new THREE.Mesh(railGeo, railMat); rail.position.set(ox + lx + off, 0.08, -95); rail.receiveShadow = true; scene.add(rail);
    const base = new THREE.Mesh(baseGeo, darkSteel); base.position.set(ox + lx + off, 0.02, -95); scene.add(base);
  }

  for (const side of [-1, 1]) {
    const platform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.4, 240), std(0xffffff, { map: platformTex, normalMap: platformNormal, roughness: 0.8 }));
    platform.position.set(ox + side * (TRACK_W / 2 + 1.3), 0.2, -100);
    platform.receiveShadow = true; platform.castShadow = true;
    scene.add(platform);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 240), std(0xffffff, { map: tactileTex, normalMap: tactileNormal, roughness: 0.6 }));
    edge.position.set(ox + side * (TRACK_W / 2 + 0.3), 0.41, -100);
    edge.receiveShadow = true;
    scene.add(edge);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 240, 4).rotateX(Math.PI / 2), darkSteel);
    for (const lx of LANE_X) { const w = wire.clone(); w.position.set(ox + lx, 10.6, -100); scene.add(w); }

    // buildings, packed side by side with varied sizes
    for (let z = 12; z > 12 - SCENERY_SPAN; ) {
      const d = rand(9, 15);
      add(building(ox, side, z - d / 2, d));
      z -= d + rand(0.4, 3);
    }
    // lamp posts
    for (let i = 0; i < SCENERY_SPAN / 14; i++) add(lampPost(ox, side, 12 - i * 14));
    // trees in the gaps between platform and buildings
    for (let i = 0; i < SCENERY_SPAN / 11; i++) {
      if (Math.random() < 0.35) continue;
      add(tree(ox + side * (TRACK_W / 2 + rand(2.9, 3.3)), 12 - i * 11 - rand(0, 6)));
    }
    // props on the platforms: crates, signs, fences from the kit
    for (let i = 0; i < SCENERY_SPAN / 18; i++) {
      const prop = platformProp();
      if (!prop) break;
      prop.position.set(ox + side * (TRACK_W / 2 + rand(1.6, 2.2)), 0.4, 12 - i * 18 - rand(0, 9));
      prop.rotation.y += rand(-0.4, 0.4);
      add(prop);
    }
  }
  // overhead gantries holding the wires
  for (let i = 0; i < SCENERY_SPAN / 35; i++) add(gantry(ox, 6 - i * 35));
}

function building(ox, side, z, d) {
  const g = new THREE.Group();
  const w = rand(6, 11), h = pick([7, 9, 11, 13, 16, 20, 24]) + rand(-0.5, 0.5);
  const wall = pick(WALLS);
  const cols = Math.max(1, Math.round(d / 3.2)), rows = Math.max(1, Math.round((h - 1.5) / 3.2));
  const front = facadeMat(wall, cols, rows);
  const sideMat = facadeMat(wall, Math.max(1, Math.round(w / 3.2)), rows);
  const plain = std(new THREE.Color(wall));
  // BoxGeometry faces: +x, -x, +y, -y, +z, -z. The face towards the track gets windows.
  const facing = side > 0 ? 1 : 0;
  const mats = [plain, plain, roofMats[0], plain, sideMat, sideMat];
  mats[facing] = front;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  body.position.y = h / 2;
  g.add(body);
  // ground floor shop band + awning on some buildings
  if (Math.random() < 0.5) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, d * 0.8), std(pick([0xc8453c, 0x2f7f74, 0x3f6fb0, 0xd99a2b])));
    awning.position.set(-side * (w / 2 + 0.5), 3.0, 0);
    awning.rotation.z = side * 0.25;
    g.add(awning);
  }
  // roof parapet + rooftop clutter
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), pick(roofMats));
  parapet.position.y = h + 0.25;
  g.add(parapet);
  if (Math.random() < 0.6) { const ac = new THREE.Mesh(G.ac, acMat); ac.position.set(rand(-w / 4, w / 4), h + 0.9, rand(-d / 4, d / 4)); g.add(ac); }
  if (Math.random() < 0.3) {
    const tank = new THREE.Mesh(G.tank, std(0x8a6a4f)); tank.position.set(rand(-w / 4, w / 4), h + 1.8, rand(-d / 4, d / 4)); g.add(tank);
    for (const lx of [-0.6, 0.6]) { const leg = new THREE.Mesh(G.lampArm, darkSteel); leg.scale.set(0.15, 16, 1); leg.position.set(tank.position.x + lx, h + 0.6, tank.position.z); g.add(leg); }
  }
  g.position.set(ox + side * (TRACK_W / 2 + 4.6 + w / 2), 0, z);
  return g;
}

function lampPost(ox, side, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(G.pole, darkSteel); pole.position.y = 2.4; g.add(pole);
  const arm = new THREE.Mesh(G.lampArm, darkSteel); arm.position.set(-side * 0.35, 4.75, 0); g.add(arm);
  const head = new THREE.Mesh(G.lampHead, steel); head.position.set(-side * 0.6, 4.7, 0); g.add(head);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.22), lampGlow); glow.position.set(-side * 0.6, 4.62, 0); g.add(glow);
  g.position.set(ox + side * (TRACK_W / 2 + 0.9), 0.4, z);
  return g;
}

function tree(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(G.trunk, trunkMat); trunk.position.y = 1.1; g.add(trunk);
  const n = 3 + (Math.random() * 2 | 0);
  for (let i = 0; i < n; i++) {
    const leaf = new THREE.Mesh(G.leaf, pick(leafMats));
    const s = rand(0.9, 1.5);
    leaf.scale.set(s, s * rand(0.8, 1.1), s);
    leaf.position.set(rand(-0.6, 0.6), 2.4 + i * 0.55 + rand(0, 0.3), rand(-0.6, 0.6));
    leaf.rotation.set(rand(0, 3), rand(0, 3), 0);
    g.add(leaf);
  }
  g.scale.setScalar(rand(0.9, 1.35));
  g.position.set(x, 0, z);
  return g;
}

function gantry(ox, z) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(G.gantryPost, steel); post.position.set(s * (TRACK_W / 2 + 2.3), 5.8, 0); g.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(TRACK_W + 5, 0.4, 0.4), steel); beam.position.y = 11.4; g.add(beam);
  const beam2 = beam.clone(); beam2.scale.y = 0.5; beam2.position.y = 10.9; g.add(beam2);
  for (const lx of LANE_X) {
    const drop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), darkSteel); drop.position.set(lx, 10.6, 0); g.add(drop);
  }
  g.position.set(ox, 0, z);
  return g;
}

function platformProp() {
  const options = ['crate', 'crate', 'chevron', 'planks'].filter(n => assets.kit[n]);
  if (!options.length) return null;
  const name = pick(options);
  const p = kitClone(name, { height: name === 'crate' ? rand(0.8, 1.0) : name === 'chevron' ? 1.2 : 1.0 });
  if (name !== 'chevron') p.rotation.y = Math.PI / 2;   // fences and crates sit sideways along the platform
  if (name === 'crate' && Math.random() < 0.4) {        // sometimes a stack of two
    const top = kitClone('crate', { height: 0.75 });
    top.position.set(0.05, 0.9 / p.scale.y, 0); top.scale.divide(p.scale); top.rotation.y = 0.4;
    p.add(top);
  }
  return p;
}

// Move everything towards the camera by dz. Anything that passes behind the camera jumps back to the far end.
export function scrollWorld(dz, dt = 0) {
  for (const [tex, unit] of scrollTex) tex.offset.y += dz / unit;
  platformTex.offset.y += dz / 4;
  tactileTex.offset.y += dz / 2;
  for (const obj of scenery) {
    obj.position.z += dz;
    if (obj.position.z > 22) obj.position.z -= SCENERY_SPAN;
  }
  for (const c of clouds) { c.position.x += dt * 1.5; if (c.position.x > 300) c.position.x -= 600; }
}
