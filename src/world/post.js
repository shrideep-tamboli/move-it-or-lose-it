// Post-processing: the "camera" the picture goes through after the 3D scene is drawn.
//
//   scene (HDR) → ambient occlusion → bloom → depth of field → lens (god rays, flare, chromatic aberration,
//   speed blur) → filmic tone mapping → finish (colour grade, vignette, film grain)
//
// One chain per player, so split screen works. Quality: 'low' skips all of it, 'high' is the default,
// 'ultra' adds ambient occlusion and depth of field while racing.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { store } from '../utils.js';

export const graphics = { quality: store.get('mioli.quality', 'high') };
export function setQuality(q) {
  graphics.quality = q;
  store.set('mioli.quality', q);
  for (const chain of chains) chain?.composer.dispose();
  chains.length = 0;
}

const LensShader = {
  uniforms: {
    tDiffuse: { value: null }, sunPos: { value: new THREE.Vector2(0.5, 0.8) }, sunOn: { value: 0 },
    aspect: { value: 1 }, speed: { value: 0 }, ca: { value: 0.00035 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 sunPos; uniform float sunOn, aspect, speed, ca; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    void main(){
      vec2 fromC = vUv - 0.5;
      float edge = length(fromC * vec2(aspect, 1.0));
      // chromatic aberration grows towards the edges of the lens
      vec2 off = fromC * ca * (1.0 + edge * 2.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      // speed blur: a zoom blur that only touches the edges, stronger the faster you run
      float sb = speed * smoothstep(0.4, 0.85, edge) * 0.009;
      if (sb > 0.001) {
        vec3 acc = col;
        for (int i = 1; i < 8; i++) acc += texture2D(tDiffuse, vUv - fromC * sb * float(i) / 7.0).rgb;
        col = acc / 8.0;
      }
      if (sunOn > 0.001) {
        // god rays: march towards the sun, gathering only the very bright sky around it (HDR > 1.4)
        vec2 d = (vUv - sunPos) / 36.0 * 0.85;
        vec2 p = vUv; float w = 1.0; vec3 rays = vec3(0.0);
        for (int i = 0; i < 36; i++) {
          p -= d;
          vec3 s = texture2D(tDiffuse, p).rgb;
          rays += max(s - 1.4, 0.0) * w;
          w *= 0.955;
        }
        col += rays * 0.055 * sunOn * vec3(1.0, 0.86, 0.62);
        // lens flare: soft ghosts mirrored through the centre, plus a warm halo
        vec2 axis = 0.5 - sunPos;
        float ghosts = 0.0;
        for (int k = 1; k < 5; k++) {
          float t = float(k) * 0.42;
          vec2 g = sunPos + axis * t * 2.0;
          float r = 0.025 + float(k) * 0.018;
          ghosts += smoothstep(r, r * 0.35, length((vUv - g) * vec2(aspect, 1.0))) * (0.16 / float(k));
        }
        float halo = smoothstep(0.03, 0.0, abs(length((vUv - sunPos) * vec2(aspect, 1.0)) - 0.32));
        col += (ghosts * vec3(0.55, 0.75, 1.0) + halo * 0.05 * vec3(1.0, 0.7, 0.45)) * sunOn;
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const FinishShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, grain: { value: 0.009 }, vignette: { value: 0.32 }, aspect: { value: 1 } },
  vertexShader: LensShader.vertexShader,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, grain, vignette, aspect; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 7.13) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // grade: gentle S-curve, warm highlights and cool shadows (the golden-hour look)
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.25);
      c += mix(vec3(-0.012, 0.0, 0.025), vec3(0.03, 0.012, -0.02), smoothstep(0.2, 0.8, l));
      c = mix(vec3(l), c, 1.08);                                  // a touch more saturation
      vec2 q = (vUv - 0.5) * vec2(aspect, 1.0);
      c *= 1.0 - vignette * smoothstep(0.45, 1.15, length(q));
      c += (hash(vUv * 1000.0) - 0.5) * grain * (1.0 - l * 0.6);  // film grain, mostly in the darks
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const chains = [];   // one per camera, rebuilt when the size or quality changes

function buildChain(renderer, scene, camera, w, h) {
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (graphics.quality === 'ultra') {
    gtao = new GTAOPass(scene, camera, w, h);
    gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
    gtao.blendIntensity = 0.85;
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.26, 0.45, 1.6);   // only true HDR highlights bloom
  composer.addPass(bloom);
  const bokeh = new BokehPass(scene, camera, { focus: 8, aperture: 0.0016, maxblur: 0.008 });
  composer.addPass(bokeh);
  const lens = new ShaderPass(LensShader);
  lens.uniforms.aspect.value = w / h;
  composer.addPass(lens);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass(FinishShader);
  finish.uniforms.aspect.value = w / h;
  composer.addPass(finish);
  return { composer, bokeh, lens, finish, gtao, w, h, camera };
}

const sunWorld = new THREE.Vector3(), tmp = new THREE.Vector3();

// Draw one player's view through its chain. opts: { sunDir, focus, menu, speed }
export function renderPost(renderer, scene, camera, i, w, h, opts) {
  let c = chains[i];
  if (!c || c.w !== w || c.h !== h || c.camera !== camera) {
    c?.composer.dispose();
    c = chains[i] = buildChain(renderer, scene, camera, w, h);
  }
  // Depth of field: always on the menu close-up; while racing only on ultra, and very soft.
  const dof = opts.menu || graphics.quality === 'ultra';
  c.bokeh.enabled = dof;
  if (dof) {
    c.bokeh.uniforms.focus.value = opts.focus;
    c.bokeh.uniforms.aperture.value = opts.menu ? 0.0032 : 0.0005;
    c.bokeh.uniforms.maxblur.value = opts.menu ? 0.009 : 0.003;
  }
  // Where is the sun on screen, and is it in front of the camera?
  sunWorld.copy(camera.position).addScaledVector(opts.sunDir, 400);
  tmp.copy(sunWorld).project(camera);
  const inFront = camera.getWorldDirection(new THREE.Vector3()).dot(opts.sunDir) > 0;
  const onScreen = inFront && Math.abs(tmp.x) < 1.3 && Math.abs(tmp.y) < 1.3;
  c.lens.uniforms.sunPos.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5);
  c.lens.uniforms.sunOn.value += ((onScreen ? 1 : 0) - c.lens.uniforms.sunOn.value) * 0.1;
  c.lens.uniforms.speed.value = opts.speed;
  c.finish.uniforms.time.value = (performance.now() / 1000) % 100;
  c.composer.render();
}

export function resetPost() { for (const c of chains) c?.composer.dispose(); chains.length = 0; }
