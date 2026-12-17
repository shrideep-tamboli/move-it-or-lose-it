// Painterly character shading, in the spirit of Arcane / Fortiche:
//   - colour is "painted" into the vertices: warm reds on nose, cheeks and ears, cool purples in the eye
//     sockets and under the jaw, crisp highlights on the nose tip and Cupid's bow (the baked ambient
//     occlusion is only the guide, like a baked AO layer under paint)
//   - directional brushstrokes modulate the colour, so surfaces read as painted, not plastic
//   - restrained shading: a soft stepped light ramp (compressed shadow falloff, never muddy black) plus
//     coloured rim lights that carve the planes of the face; no shiny subsurface sheen
import * as THREE from 'three';

// ---- brushstroke texture: short flat-bristle strokes in clusters that follow one direction ----
let brushTex = null;
function brush() {
  if (brushTex) return brushTex;
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let cl = 0; cl < 140; cl++) {
    const cx = Math.random() * S, cy = Math.random() * S, ang = -0.6 + Math.random() * 0.5;
    for (let k = 0; k < 14; k++) {
      const x = cx + (Math.random() - 0.5) * 60, y = cy + (Math.random() - 0.5) * 60, len = 18 + Math.random() * 42, w = 4 + Math.random() * 9;
      const v = Math.random() < 0.5 ? 255 : 0;
      g.save(); g.translate(x, y); g.rotate(ang + (Math.random() - 0.5) * 0.25);
      g.fillStyle = `rgba(${v},${v},${v},${0.035 + Math.random() * 0.06})`;
      g.fillRect(-len / 2, -w / 2, len, w);
      g.restore();
    }
  }
  // wrap the edges so the tile repeats without seams
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  brushTex = t;
  return t;
}

// ---- soft stepped light ramp ----
let ramp = null;
function gradient() {
  if (ramp) return ramp;
  const data = new Uint8Array([88, 140, 196, 234, 255]);
  ramp = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter;   // linear between steps: soft, painterly bands
  ramp.needsUpdate = true;
  return ramp;
}

const cache = new Map();
export function painterlyMaterial(src, { skin = false } = {}) {
  const key = src.uuid + skin;
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshToonMaterial({
    color: src.color.clone(), vertexColors: true, gradientMap: gradient(),
  });
  m.userData.brush = { value: brush() };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.brushMap = m.userData.brush;
    shader.uniforms.brushScale = { value: skin ? 18.0 : 12.0 };
    shader.uniforms.brushAmt = { value: skin ? 0.22 : 0.24 };
    shader.uniforms.rimWarm = { value: new THREE.Color(skin ? 0xff9a5c : 0xffb070) };
    shader.uniforms.rimCool = { value: new THREE.Color(0x6f8cff) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position; vObjN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vObjPos; varying vec3 vObjN;
        uniform sampler2D brushMap; uniform float brushScale, brushAmt; uniform vec3 rimWarm, rimCool;
        float brushAt(){
          vec3 w = pow(abs(normalize(vObjN)), vec3(4.0)); w /= (w.x + w.y + w.z);
          vec3 p = vObjPos * brushScale;
          return texture2D(brushMap, p.yz).r * w.x + texture2D(brushMap, p.xz).r * w.y + texture2D(brushMap, p.xy).r * w.z;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 1.0 + (brushAt() - 0.5) * 2.0 * brushAmt;`)
      .replace('#include <opaque_fragment>', `
        float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float rim = smoothstep(0.55, 0.95, 1.0 - facing);
        // warm rim on the side away from the viewer's left, cool rim on the other: carves the planes
        float side = normal.x * 0.5 + 0.5;
        outgoingLight += mix(rimCool, rimWarm, side) * rim * 0.38 * diffuseColor.rgb * 1.6;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'painterly' + (skin ? 's' : 'c');
  cache.set(key, m);
  return m;
}

// ---- paint the skin colour into the vertices ----
const gauss = (d, r) => Math.exp(-(d * d) / (2 * r * r));

// mesh: a skin part of a character, still in the file's own coordinates (face looks along +x).
// eyes: the two eye centres [x, y, z] in the same coordinates (from eyes.js), or null for hands/arms.
export function paintSkin(mesh, eyes) {
  const g = mesh.geometry, pos = g.attributes.position, n = pos.count;
  let col = g.attributes.color;
  if (!col) { col = new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('color', col); }
  const v = new THREE.Vector3();
  // find landmarks from the eyes: nose tip = the most forward point below and between them
  let nose = null, mid = null, eyeGap = 0.05;
  if (eyes) {
    mid = new THREE.Vector3().fromArray(eyes[0]).add(new THREE.Vector3().fromArray(eyes[1])).multiplyScalar(0.5);
    eyeGap = new THREE.Vector3().fromArray(eyes[0]).distanceTo(new THREE.Vector3().fromArray(eyes[1]));
    let best = -Infinity;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i);
      const dy = mid.y - v.y, dz = Math.abs(v.z - mid.z);
      if (dy > eyeGap * 0.15 && dy < eyeGap * 0.8 && dz < eyeGap * 0.35 && v.x > best) { best = v.x; nose = v.clone(); }
    }
  }
  const warm = new THREE.Color(1.16, 0.8, 0.74), cool = new THREE.Color(0.78, 0.78, 1.06), c = new THREE.Color();
  const R = eyeGap;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i);
    const ao = col.getX(i);                                  // baked occlusion, 0.28..1
    const shade = 0.78 + 0.22 * Math.min(1, Math.max(0, (ao - 0.28) / 0.72));
    c.setRGB(shade, shade, shade);
    // cool purples where light can't reach (eye sockets, under the jaw, creases)
    c.lerp(new THREE.Color(shade * cool.r, shade * cool.g, shade * cool.b), Math.min(1, (1 - ao) * 1.6));
    if (eyes && nose) {
      let wWarm = 0;
      wWarm += gauss(v.distanceTo(nose), R * 0.28) * 0.9;                                  // nose
      for (const e of eyes) {                                                               // cheeks
        const cheek = new THREE.Vector3(e[0] - R * 0.05, e[1] - R * 0.55, e[2] + Math.sign(e[2] - mid.z) * R * 0.18);
        wWarm += gauss(v.distanceTo(cheek), R * 0.32) * 0.75;
      }
      const ear = Math.abs(v.z - mid.z) > R * 1.05 && v.x < mid.x - R * 0.25 ? 0.8 : 0;   // ears
      wWarm = Math.min(1, wWarm + ear);
      c.r *= 1 + (warm.r - 1) * wWarm; c.g *= 1 + (warm.g - 1) * wWarm; c.b *= 1 + (warm.b - 1) * wWarm;
      const under = Math.max(0, (nose.y - R * 0.9 - v.y) / (R * 0.6));                    // under the jaw
      if (under > 0) c.lerp(new THREE.Color(c.r * cool.r, c.g * cool.g, c.b * cool.b), Math.min(0.7, under));
      // crisp painted highlights: nose tip, Cupid's bow, inner eye corners
      let hi = gauss(v.distanceTo(nose), R * 0.07) * 0.32;
      hi += gauss(v.distanceTo(new THREE.Vector3(nose.x - R * 0.04, nose.y - R * 0.32, nose.z)), R * 0.06) * 0.22;
      for (const e of eyes) hi += gauss(v.distanceTo(new THREE.Vector3(e[0], e[1], mid.z + (e[2] - mid.z) * 0.45)), R * 0.05) * 0.14;
      c.r += hi; c.g += hi * 0.95; c.b += hi * 0.85;
    }
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}
