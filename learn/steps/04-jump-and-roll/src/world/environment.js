// The scenery: track, platforms, buildings and lamp posts.
// The runner never actually moves forward — the world scrolls towards the camera instead.
import * as THREE from 'three';
import { scene } from './scene.js';
import { lambert, trackTex, windowTex } from './textures.js';
import { TRACK_W, SCENERY_SPAN } from '../config.js';
import { rand, pick } from '../utils.js';

const scenery = [];   // every object here is moved each frame and recycled when it passes the camera
const BUILDING_COLORS = [0xe9a17b, 0xf2d27a, 0x9cc3e6, 0xc9a7e0, 0xa8d8b0, 0xf0b6c3, 0xd9d4c7];
const trackMat = lambert(0xffffff, { map: trackTex });
const poleMat = lambert(0x50565e), lampMat = lambert(0xfff6c8, { emissive: 0x7a6a2a });
const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), lampGeo = new THREE.BoxGeometry(0.7, 0.16, 0.3);

export function buildEnvironment(offsets) {
  const field = new THREE.Mesh(new THREE.PlaneGeometry(400, 260), lambert(0x58715a));
  field.rotation.x = -Math.PI / 2;
  field.position.set(0, -0.02, -100);
  scene.add(field);
  offsets.forEach(buildTrack);
}

// One complete track with its own buildings, centred at x = ox.
function buildTrack(ox) {
  const track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W, 200), trackMat);
  track.rotation.x = -Math.PI / 2;
  track.position.set(ox, 0, -90);
  scene.add(track);

  for (const side of [-1, 1]) {
    const platform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 240), lambert(0xb9b4ab));
    platform.position.set(ox + side * (TRACK_W / 2 + 1.3), 0.175, -100);
    scene.add(platform);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.37, 240), lambert(0xffd23f));
    edge.position.set(ox + side * (TRACK_W / 2 + 0.09), 0.18, -100);
    scene.add(edge);

    for (let i = 0; i < SCENERY_SPAN / 15; i++) {
      const w = rand(6, 10), h = rand(7, 26), d = rand(9, 13.5);
      const tex = windowTex.clone();
      tex.repeat.set(Math.max(1, Math.round(d / 3)), Math.max(1, Math.round(h / 3)));
      tex.needsUpdate = true;
      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(pick(BUILDING_COLORS), { map: tex }));
      building.position.set(ox + side * (TRACK_W / 2 + 3.4 + w / 2), h / 2, 12 - i * 15);
      scene.add(building);
      scenery.push(building);
    }
    for (let i = 0; i < SCENERY_SPAN / 14; i++) {
      const lampPost = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.y = 2.3; lampPost.add(pole);
      const lamp = new THREE.Mesh(lampGeo, lampMat); lamp.position.set(-side * 0.3, 4.55, 0); lampPost.add(lamp);
      lampPost.position.set(ox + side * (TRACK_W / 2 + 0.9), 0.35, 12 - i * 14);
      scene.add(lampPost);
      scenery.push(lampPost);
    }
  }
}

// Move everything towards the camera by dz. Anything that passes behind the camera jumps back to the far end.
export function scrollWorld(dz) {
  trackTex.offset.y += dz / 4;   // one texture tile = 4 world units
  for (const obj of scenery) {
    obj.position.z += dz;
    if (obj.position.z > 18) obj.position.z -= SCENERY_SPAN;
  }
}
