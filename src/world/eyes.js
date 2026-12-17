// Painted eyes. The character models have sculpted eye shapes but no textures, so we draw an eye
// (white, coloured iris, pupil, shine) on a canvas and project it onto the face with a decal,
// which wraps the picture over the curved surface like a sticker.
import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';

// Eye centres were found by raycasting the face of each model (model units, before scaling).
// mesh = the part the eye is projected onto, size = width of the eye.
export const EYE_SPOTS = {
  Mia: { iris: '#4c8a5a', lash: true, spots: [
    { mesh: 'tripo_part_25', pos: [0.09827, 0.12133, -0.34645], size: 0.0255 },
    { mesh: 'tripo_part_25', pos: [0.10203, 0.11202, -0.39621], size: 0.0232 },
  ] },
  Dex: { iris: '#3d2414', spots: [
    { mesh: 'tripo_part_13', pos: [0.04513, 0.14295, -0.13345], size: 0.0245 },
    { mesh: 'tripo_part_13', pos: [0.04504, 0.13801, -0.18783], size: 0.0232 },
  ] },
  Kai: { iris: '#6a3f22', spots: [
    { mesh: 'tripo_part_16', pos: [0.04525, 0.13444, 0.11699], size: 0.0215 },
    { mesh: 'tripo_part_16', pos: [0.03878, 0.13058, 0.06517], size: 0.0215 },
  ] },
  Zip: { iris: '#2f78c8', spots: [
    { mesh: 'tripo_part_74', pos: [0.0575, 0.10577, 0.34905], size: 0.0335 },
    { mesh: 'tripo_part_73', pos: [0.04707, 0.10066, 0.29453], size: 0.0320 },
  ] },
};

const texCache = new Map();
function eyeTexture(iris, lash) {
  const key = iris + lash;
  if (texCache.has(key)) return texCache.get(key);
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2;

  // Painted eyes in the Arcane manner: an almond shape with pointed corners, the iris tucked under a heavy
  // dark upper lash line (never a ring of white all round), a painted iris lighter at the bottom,
  // one crisp highlight, and a warm lower lid.
  const rx = S * 0.44, top = S * 0.3, bot = S * 0.26;
  const almond = () => {
    g.beginPath();
    g.moveTo(cx - rx, cy + S * 0.02);
    g.bezierCurveTo(cx - rx * 0.55, cy - top * 1.25, cx + rx * 0.45, cy - top * 1.3, cx + rx, cy - S * 0.03);
    g.bezierCurveTo(cx + rx * 0.5, cy + bot * 1.15, cx - rx * 0.5, cy + bot * 1.2, cx - rx, cy + S * 0.02);
    g.closePath();
  };
  g.save();
  almond(); g.clip();
  // sclera: warm off-white, shaded towards the corners and under the lid
  const scl = g.createRadialGradient(cx, cy + S * 0.04, S * 0.05, cx, cy, rx);
  scl.addColorStop(0, '#f2e8de'); scl.addColorStop(0.7, '#dccbbf'); scl.addColorStop(1, '#b89a8e');
  g.fillStyle = scl; g.fillRect(0, 0, S, S);
  // iris
  const ir = S * 0.25, iy = cy + S * 0.01;
  const base = new THREE.Color(iris);
  const lighter = '#' + base.clone().lerp(new THREE.Color('#fff4d8'), 0.45).getHexString();
  const deep = '#' + base.clone().multiplyScalar(0.4).getHexString();
  const grad = g.createLinearGradient(0, iy - ir, 0, iy + ir);
  grad.addColorStop(0, deep); grad.addColorStop(0.45, iris); grad.addColorStop(1, lighter);
  g.fillStyle = grad;
  g.beginPath(); g.arc(cx, iy, ir, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,240,210,.18)'; g.lineWidth = 2;               // painted fibres
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
    g.beginPath(); g.moveTo(cx + Math.cos(a) * ir * 0.4, iy + Math.sin(a) * ir * 0.4); g.lineTo(cx + Math.cos(a + 0.08) * ir * 0.85, iy + Math.sin(a + 0.08) * ir * 0.85); g.stroke();
  }
  g.strokeStyle = 'rgba(20,12,8,.75)'; g.lineWidth = S * 0.03;             // limbal ring
  g.beginPath(); g.arc(cx, iy, ir * 0.95, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#120b08';
  g.beginPath(); g.arc(cx, iy, ir * 0.4, 0, Math.PI * 2); g.fill();
  // shadow of the upper lid across the top of the eye
  const lid = g.createLinearGradient(0, cy - top, 0, cy - top * 0.1);
  lid.addColorStop(0, 'rgba(45,22,20,.7)'); lid.addColorStop(1, 'rgba(45,22,20,0)');
  g.fillStyle = lid; g.fillRect(0, 0, S, S);
  // one crisp highlight
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(cx - ir * 0.32, iy - ir * 0.3, ir * 0.17, ir * 0.13, -0.5, 0, Math.PI * 2); g.fill();
  g.restore();
  // heavy upper lash line with a flick at the outer corner, and a soft warm lower lid
  g.strokeStyle = '#1c100c'; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = lash ? S * 0.07 : S * 0.05;
  g.beginPath();
  g.moveTo(cx - rx * 1.02, cy + S * 0.02);
  g.bezierCurveTo(cx - rx * 0.55, cy - top * 1.25, cx + rx * 0.45, cy - top * 1.3, cx + rx * 1.02, cy - S * 0.03);
  if (lash) g.lineTo(cx + rx * 1.18, cy - S * 0.1);
  g.stroke();
  g.strokeStyle = 'rgba(150,70,60,.45)'; g.lineWidth = S * 0.025;
  g.beginPath();
  g.moveTo(cx + rx * 0.9, cy + S * 0.0);
  g.bezierCurveTo(cx + rx * 0.5, cy + bot * 1.15, cx - rx * 0.5, cy + bot * 1.2, cx - rx * 0.9, cy + S * 0.03);
  g.stroke();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

// Add eye decals to one character group (straight out of the GLB, before it is scaled or turned).
// The face looks along +x in the model file, so the decal is projected from +x.
export function addEyes(group, name) {
  const info = EYE_SPOTS[name];
  if (!info) return;
  group.updateMatrixWorld(true);
  const mat = new THREE.MeshStandardMaterial({
    map: eyeTexture(info.iris, !!info.lash), transparent: true, roughness: 0.45, metalness: 0,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
  });
  const look = new THREE.Object3D();
  for (const s of info.spots) {
    const target = group.getObjectByName(s.mesh);
    if (!target) continue;
    const p = new THREE.Vector3(...s.pos);
    look.position.copy(p);
    look.lookAt(p.clone().add(new THREE.Vector3(1, 0, 0)));
    const geo = new DecalGeometry(target, p, look.rotation, new THREE.Vector3(s.size * 0.95, s.size * 0.8, s.size * 0.9));
    // DecalGeometry gives world positions; the group is still at the origin here, so they are group-local.
    const eye = new THREE.Mesh(geo, mat);
    eye.renderOrder = 2;
    eye.castShadow = false;
    group.add(eye);
  }
}
