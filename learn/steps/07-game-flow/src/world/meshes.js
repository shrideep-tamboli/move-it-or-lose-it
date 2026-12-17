// 3D models for obstacles and coins. (The rules for *where* they go live in game/course.js.)
import * as THREE from 'three';
import { scene } from './scene.js';
import { lambert, stripeTex, gateTex, trainMaterials } from './textures.js';

const metal = lambert(0x9aa3ad);
const hurdleBarMat = lambert(0xffffff, { map: stripeTex });
const gateMat = lambert(0xffffff, { map: gateTex });
const gateEdgeMat = lambert(0x161616);
const coinMat = lambert(0xffc531, { emissive: 0x6b4700 });

// Shared geometries (built once, reused by every obstacle).
const G = {
  hurdlePost: new THREE.BoxGeometry(0.12, 0.95, 0.12),
  hurdleFoot: new THREE.BoxGeometry(0.14, 0.06, 0.6),
  hurdleBar: new THREE.BoxGeometry(1.9, 0.32, 0.12),
  gatePost: new THREE.BoxGeometry(0.16, 2.7, 0.16),
  gateBoard: new THREE.BoxGeometry(2.0, 1.15, 0.14),
  coin: new THREE.CylinderGeometry(0.34, 0.34, 0.08, 24).rotateX(Math.PI / 2),
};
const trainGeoCache = new Map();
function trainGeo(len) {
  if (!trainGeoCache.has(len)) trainGeoCache.set(len, new THREE.BoxGeometry(2.0, 3.0, len));
  return trainGeoCache.get(len);
}

// o = { type: 'hurdle' | 'gate' | 'train', len, color }
export function buildObstacleMesh(o) {
  const group = new THREE.Group();
  if (o.type === 'hurdle') {
    for (const sx of [-0.88, 0.88]) {
      const post = new THREE.Mesh(G.hurdlePost, metal); post.position.set(sx, 0.475, 0); group.add(post);
      const foot = new THREE.Mesh(G.hurdleFoot, metal); foot.position.set(sx, 0.03, 0); group.add(foot);
    }
    const bar = new THREE.Mesh(G.hurdleBar, hurdleBarMat); bar.position.y = 0.78; group.add(bar);
  } else if (o.type === 'gate') {
    for (const sx of [-0.95, 0.95]) {
      const post = new THREE.Mesh(G.gatePost, gateEdgeMat); post.position.set(sx, 1.35, 0); group.add(post);
    }
    const board = new THREE.Mesh(G.gateBoard, [gateEdgeMat, gateEdgeMat, gateEdgeMat, gateEdgeMat, gateMat, gateMat]);
    board.position.y = 1.9; group.add(board);
  } else {
    const body = new THREE.Mesh(trainGeo(o.len), trainMaterials(o.color, o.len));
    body.position.y = 1.55; group.add(body);
  }
  scene.add(group);
  return group;
}

export function buildCoinMesh() {
  const coin = new THREE.Mesh(G.coin, coinMat);
  scene.add(coin);
  return coin;
}

export function removeMesh(mesh) { scene.remove(mesh); }
