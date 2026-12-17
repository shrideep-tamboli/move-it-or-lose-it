// The 3D stage: renderer, sky, sunlight with shadows, image-based lighting, and one chase camera per player.
import * as THREE from 'three';
import { TRACK_OFFSETS, CAMERA_VIEW, PLAYER_COUNT } from '../config.js';
import { renderPost, graphics } from './post.js';

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PLAYER_COUNT === 2 ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;   // film-like contrast, bright highlights don't clip
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);   // lets us draw several viewports (split screen)

export const scene = new THREE.Scene();

// ---- Sky: a big dome with a vertical colour gradient and a soft sun glow ----
// Golden hour: the sun hangs low at the far end of the street, so light pours down the tracks towards you.
export const SKY = { top: new THREE.Color(0x2467ae), horizon: new THREE.Color(0xffcfaa), ground: new THREE.Color(0x8f8a78) };
export const SUN_DIR = new THREE.Vector3(-0.1, 0.27, -0.96).normalize();
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    top: { value: SKY.top }, horizon: { value: SKY.horizon }, ground: { value: SKY.ground },
    sunDir: { value: SUN_DIR }, sunColor: { value: new THREE.Color(0xffd9a0) },
  },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform vec3 top, horizon, ground, sunDir, sunColor; varying vec3 vDir;
    void main(){
      float h = vDir.y;
      vec3 col = mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.55));
      col = mix(col, ground, 1.0 - smoothstep(-0.12, 0.0, h));
      float s = max(dot(normalize(vDir), sunDir), 0.0);
      col += sunColor * (pow(s, 1400.0) * 6.0 + pow(s, 60.0) * 0.44 + pow(s, 8.0) * 0.22);   // sun disc + glow (HDR, feeds the god rays)
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), skyMat);
sky.renderOrder = -10;
scene.add(sky);
scene.fog = new THREE.Fog(new THREE.Color(0xe9c6ab), 48, 213);   // warm haze: far things melt into the low sun

// ---- Image-based lighting: the sky itself lights shiny surfaces (trains, coins, rails) ----
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat.clone()));
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();
}

// ---- Lights ----
const hemi = new THREE.HemisphereLight(0xc6dcff, 0x6b5a48, 0.85);
scene.add(hemi);
// Cool fill from behind the camera: in a real golden-hour shot the blue sky lights what the sun can't.
const fill = new THREE.DirectionalLight(0x9fc2ff, 1.1);
fill.position.set(-4, 6, 12);
scene.add(fill);
export const sun = new THREE.DirectionalLight(0xffcf96, 4.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 16, bottom: -16, near: 1, far: 260 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
function aimSun(ox) {   // the shadow area follows whichever track is being drawn
  sun.position.set(ox, 0, -22).addScaledVector(SUN_DIR, 120);
  sun.target.position.set(ox, 0, -22);
  sun.target.updateMatrixWorld();
}

// One camera per player, each placed behind its own track.
export const cameras = TRACK_OFFSETS.map((ox) => {
  const cam = new THREE.PerspectiveCamera(CAMERA_VIEW.fov, 1, 0.1, 600);
  cam.position.set(ox, CAMERA_VIEW.y, CAMERA_VIEW.z);
  cam.lookAt(ox, 1.3, -9);
  cam.userData.baseFov = CAMERA_VIEW.fov;
  return cam;
});

export function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = (w / cameras.length) / h;
  for (const cam of cameras) {
    cam.aspect = aspect;
    cam.userData.baseFov = aspect < CAMERA_VIEW.narrowBelow ? CAMERA_VIEW.narrowFov : CAMERA_VIEW.fov;  // narrow views need a wider lens
    cam.fov = cam.userData.baseFov;
    cam.updateProjectionMatrix();
  }
}

// Draw the scene once per camera, each into its own slice of the screen.
export function render() {
  const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  const slice = Math.floor(w / cameras.length);
  cameras.forEach((cam, i) => {
    const x = i * slice, vw = i === cameras.length - 1 ? w - x : slice;
    aimSun(TRACK_OFFSETS[i]);
    sky.position.copy(cam.position);
    renderer.setViewport(x, 0, vw, h);
    renderer.setScissor(x, 0, vw, h);
    if (graphics.quality === 'low') renderer.render(scene, cam);
    else renderPost(renderer, scene, cam, i, vw, h, { sunDir: SUN_DIR, ...cam.userData.post });
  });
}
