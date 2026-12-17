// Procedural obstacle models, ramps, coins and power-ups. Course rules live in game/course.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scene } from './scene.js';
import { std, canvasTex, gateTex, rampTopTex, rampSideTex, normalFrom } from './textures.js';
import { kitClone } from './assets.js';
import { ROOF_Y, RAMP_LEN } from '../config.js';

const steel = std(0x9aa3ad, { metalness: 0.8, roughness: 0.35 });
const blackSteel = std(0x1c1d20, { metalness: 0.5, roughness: 0.5 });
const gateMat = std(0xffffff, { map: gateTex, roughness: 0.6 });
const redLight = std(0xff2a2a, { emissive: 0xff1a1a, emissiveIntensity: 2.2 });
const rampTop = std(0xffffff, { map: rampTopTex, normalMap: normalFrom(rampTopTex, 2.5), roughness: 0.55, metalness: 0.35 });
const rampSide = std(0xffffff, { map: rampSideTex, roughness: 0.7, metalness: 0.4 });

// Train models: their natural length at track scale decides which lengths they're used for.
export const TRAIN_MODELS = { long: ['train_green', 'train_yellow', 'train_blue'], short: ['train_red'] };

const warnLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(5) });
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
const G = {
  lamp: new THREE.SphereGeometry(0.13, 12, 8),
  beam: new THREE.ConeGeometry(1.1, 10, 20, 1, true),
  gatePost: new THREE.BoxGeometry(0.16, 2.9, 0.16),
  gateBoard: new THREE.BoxGeometry(2.0, 1.15, 0.12),
  light: new THREE.SphereGeometry(0.09, 12, 8),
  bubble: new THREE.SphereGeometry(0.72, 24, 16),
  ring: new THREE.TorusGeometry(0.62, 0.04, 8, 40),
};

// Enamel route plaques and amber destination displays on the cab.
const signs = new Map();
function cabSign(model) {
  if (!signs.has(model)) {
    const label = {train_green:'04  GARDENS',train_red:'01  CENTRAL',train_yellow:'07  MARKET',train_blue:'02  HARBOR'}[model];
    const map=canvasTex(512,96,(g,w,h)=>{
      g.fillStyle='#101923'; g.fillRect(0,0,w,h);
      g.fillStyle='#ffcb65'; g.font='bold 62px monospace'; g.textAlign='center';
      g.fillText(label,256,69);
      g.fillStyle='#0e132450';
      for(let y=0;y<h;y+=5) g.fillRect(0,y,w,1);
    });
    signs.set(model,new THREE.MeshBasicMaterial({map}));
  }
  return signs.get(model);
}
const trainPaint = [0x287d70, 0xd39b32, 0x315d83, 0x9b3e38];
const trainGlass = new THREE.MeshPhysicalMaterial({ color: 0x243b4c, metalness: 0.42, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.16 });
const rubber = std(0x191a1c, { roughness: 0.92 });
const warmWhite = new THREE.MeshStandardMaterial({ color: 0xffdf9a, emissive: 0xffa52f, emissiveIntensity: 3.2 });
const redMarker = new THREE.MeshStandardMaterial({ color: 0xff352a, emissive: 0xe61910, emissiveIntensity: 2.1 });
const chrome = std(0xb6c2ca, { metalness: 0.88, roughness: 0.22 });
const ventMat = std(0x343c43, { metalness: 0.58, roughness: 0.55 });

function box(group, w, h, d, mat, x, y, z, round = 0) {
  const geo = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return m;
}

// Hand-built commuter railcars: enamelled body panels, glazed windows, door seams,
// undercarriage, steel wheelsets, marker lamps and couplers. No imported train mesh.
function buildTrain(o) {
  const g = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({
    color: trainPaint[Math.max(0, TRAIN_MODELS.long.concat(TRAIN_MODELS.short).indexOf(o.model))] ?? 0x287d70,
    metalness: 0.34, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.22,
  });
  const length = o.len, bodyY = 1.74, bodyH = 2.48;
  box(g, 2.1, bodyH, length, paint, 0, bodyY, 0, 0.12);
  box(g, 2.12, 0.2, length - 0.2, trim, 0, 0.78, 0.02, 0.04);
  box(g, 2.14, 0.28, length - 0.16, paint, 0, 0.98, 0.02, 0.04);
  const front=length/2;
  box(g,1.52,.28,.035,cabSign(o.model),0,1.88,front+.07,.012);
  box(g,1.83,.065,.035,trim,0,1.67,front+.07);
  box(g,1.85,.17,.08,rubber,0,.76,front+.05,.035);
  for(const side of [-1,1]){
    box(g,.38,.51,.04,trainGlass,side*.77,2.44,front+.02,.04);
    box(g,.09,.14,.035,warmWhite,side*.85,1.15,front+.03,.025);
    box(g,.018,.08,length-.32,trim,side*1.052,1.91,0);
  }
  // Repeated windows on both flanks, set into dark rubber gaskets.
  const count = Math.max(3, Math.floor(length / 2.15));
  for (let i = 0; i < count; i++) {
    const z = -length / 2 + 1.25 + i * (length - 2.5) / Math.max(1, count - 1);
    for (const side of [-1, 1]) {
      box(g, 0.035, 0.68, 1.38, rubber, side * 1.06, 2.37, z);
      box(g, 0.045, 0.59, 1.26, trainGlass, side * 1.084, 2.38, z);
      box(g, 0.05, 0.045, 1.30, chrome, side * 1.105, 2.03, z);
    }
  }
  // End cab windows and inset doors at both ends make the car read correctly in motion.
  for (const end of [-1, 1]) {
    box(g, 1.14, 0.76, 0.035, rubber, 0, 2.46, end * (length / 2 - 0.02));
    box(g, 0.98, 0.64, 0.045, trainGlass, 0, 2.47, end * (length / 2 + 0.006));
    box(g, 0.58, 1.18, 0.045, trim, 0, 1.48, end * (length / 2 + 0.025));
    for (const x of [-0.62, 0.62]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), o.moving && end > 0 ? warmWhite : redMarker);
      lamp.position.set(x, 1.15, end * (length / 2 + 0.05)); g.add(lamp);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 20), chrome);
      bezel.position.copy(lamp.position); g.add(bezel);
    }
    box(g, 0.34, 0.16, 0.55, blackSteel, 0, 0.55, end * (length / 2 + 0.18), 0.035);
    box(g, 0.22, 0.2, 0.12, chrome, 0, 0.55, end * (length / 2 + 0.47), 0.035);
  }
  // Dark chassis and realistic paired bogies with metal hubs.
  box(g, 1.65, 0.42, length - 0.8, blackSteel, 0, 0.58, 0, 0.07);
  for (const z of [-length * 0.32, length * 0.32]) {
    box(g, 1.85, 0.23, 1.18, blackSteel, 0, 0.37, z, 0.045);
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.17, 24), rubber);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 0.88, 0.35, z); g.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.19, 20), chrome);
      hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); g.add(hub);
    }
  }
  // Roof ventilation panels and recessed slats give the train a readable silhouette
  // from the chase camera while keeping the roof at its collision height.
  for (const z of [-length * 0.28, length * 0.28]) {
    box(g, 1.25, 0.035, 1.5, ventMat, 0, ROOF_Y - 0.025, z);
    for (let i = 0; i < 5; i++) box(g, 1.05, 0.022, 0.055, chrome, 0, ROOF_Y - 0.005, z - 0.52 + i * 0.26);
  }
  for (const side of [-1, 1]) {
    for (const z of [-length * 0.39, length * 0.39]) {
      box(g, 0.045, 1.5, 0.04, chrome, side * 1.064, 1.65, z);
      box(g, 0.05, 0.12, 0.22, chrome, side * 1.08, 1.62, z + 0.18);
    }
  }
  if (o.moving) {
    for (const sx of [-0.62, 0.62]) {
      const beam = new THREE.Mesh(G.beam, beamMat); beam.position.set(sx * 0.8, 0.55, length / 2 + 5); beam.rotation.x = -Math.PI / 2 - 0.03; g.add(beam);
    }
    const roofLight = new THREE.Mesh(G.lamp, warnLight); roofLight.position.set(0, ROOF_Y - 0.12, length / 2 + .04); g.add(roofLight); g.userData.warn = roofLight;
  }
  return g;
}

const trim = std(0xe5e2d8, { metalness: 0.28, roughness: 0.42 });
function buildHurdle(variant) {
  const g = new THREE.Group();
  const frame = std(variant === 'barrier' ? 0xd7d4c8 : 0x65717a, { metalness: 0.72, roughness: 0.3 });
  const orange = std(0xf07832, { metalness: 0.14, roughness: 0.48 });
  for (const x of [-0.82, 0.82]) {
    box(g, 0.12, 0.82, 0.13, frame, x, 0.42, 0);
    box(g, 0.58, 0.09, 0.52, blackSteel, x, 0.08, 0, 0.025);
    const brace = box(g, 0.075, 0.74, 0.075, frame, x * 0.55, 0.39, 0); brace.rotation.z = x > 0 ? -0.55 : 0.55;
  }
  box(g, 1.92, 0.27, 0.24, orange, 0, 0.82, 0, 0.055);
  // Reflective diagonal bands catch the key light and read clearly at distance.
  for (let x = -0.78; x < 0.9; x += 0.48) {
    const stripe = box(g, 0.13, 0.27, 0.255, trim, x, 0.82, 0.012, 0.012); stripe.rotation.z = -0.28;
  }
  return g;
}

// A wedge: low end towards the player (+z), high end (ROOF_Y) at the train's front (-z).
function rampGeometry(w, L, H) {
  const x0 = -w / 2, x1 = w / 2, zf = L / 2, zb = -L / 2;
  const g = new THREE.BufferGeometry();
  const pos = [], uv = [], groups = [];
  const quad = (a, b, c, d, uvs) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...uvs[0], ...uvs[1], ...uvs[2], ...uvs[0], ...uvs[2], ...uvs[3]); };
  // slope (top surface)
  quad([x0, 0, zf], [x1, 0, zf], [x1, H, zb], [x0, H, zb], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  groups.push([0, 6, 0]);
  // sides (triangles) and back
  pos.push(x0, 0, zf, x0, H, zb, x0, 0, zb); uv.push(0, 0, 1, 1, 1, 0);
  pos.push(x1, 0, zf, x1, 0, zb, x1, H, zb); uv.push(0, 0, 1, 0, 1, 1);
  quad([x1, 0, zb], [x0, 0, zb], [x0, H, zb], [x1, H, zb], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  groups.push([6, 12, 1]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  for (const [start, count, m] of groups) g.addGroup(start, count, m);
  return g;
}
const RAMP_GEO = rampGeometry(2.05, RAMP_LEN, ROOF_Y);
rampTopTex.repeat.set(1, RAMP_LEN / 4);

// o = { type: 'hurdle' | 'gate' | 'train' | 'ramp', len, model, variant }
export function buildObstacleMesh(o) {
  const group = new THREE.Group();
  if (o.type === 'hurdle') {
    group.add(buildHurdle(o.variant));
  } else if (o.type === 'gate') {
    for (const sx of [-0.95, 0.95]) {
      const post = new THREE.Mesh(G.gatePost, blackSteel); post.position.set(sx, 1.45, 0); group.add(post);
      const light = new THREE.Mesh(G.light, redLight); light.position.set(sx, 2.95, 0); group.add(light);
      box(group, 0.32, 0.1, 0.48, blackSteel, sx, 0.06, 0, 0.025);
      box(group, 0.2, 0.16, 0.2, chrome, sx, 2.55, 0, 0.025);
      for (const y of [1.52, 2.28]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 6), chrome);
        bolt.rotation.x = Math.PI / 2; bolt.position.set(sx, y, 0.1); group.add(bolt);
      }
    }
    const board = new THREE.Mesh(G.gateBoard, [blackSteel, blackSteel, steel, steel, gateMat, gateMat]);
    board.position.y = 1.92; group.add(board);
    group.userData.lights = group.children.filter(c => c.material === redLight);
  } else if (o.type === 'ramp') {
    const ramp = new THREE.Mesh(RAMP_GEO, [rampTop, rampSide]);
    group.add(ramp);
  } else {
    const train = buildTrain(o);
    group.add(train);
    group.userData.warn = train.userData.warn;
  }
  group.traverse(c => { if (c.isMesh && !c.material.isMeshBasicMaterial) { c.castShadow = true; c.receiveShadow = true; } });
  scene.add(group);
  return group;
}

export function buildCoinMesh() {
  const coin = kitClone('coin', { height: 0.62 });
  coin.traverse(c => { if (c.isMesh) c.castShadow = true; });
  scene.add(coin);
  return coin;
}

// Power-ups float inside a soft glowing bubble so they stand out from coins.
const POWER_MODEL = { magnet: 'magnet', sneakers: 'sneaker', jetpack: 'jetpack', board: 'hoverboard', star: 'star' };
const POWER_TINT = { magnet: 0xff5252, sneakers: 0x6bff7a, jetpack: 0xffa040, board: 0x4fb4ff, star: 0xffe14a };
export function buildPowerMesh(kind) {
  const g = new THREE.Group();
  const m = kitClone(POWER_MODEL[kind], { height: kind === 'board' ? 0.7 : 0.8 });
  m.position.y = -0.4;
  g.add(m);
  const bubble = new THREE.Mesh(G.bubble, new THREE.MeshStandardMaterial({
    color: POWER_TINT[kind], emissive: POWER_TINT[kind], emissiveIntensity: 0.35, transparent: true, opacity: 0.22,
    roughness: 0.1, metalness: 0, depthWrite: false,
  }));
  g.add(bubble);
  const ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: POWER_TINT[kind], transparent: true, opacity: 0.8 }));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  g.userData.spin = m;
  g.userData.ring = ring;
  scene.add(g);
  return g;
}

export function removeMesh(mesh) { scene.remove(mesh); }
