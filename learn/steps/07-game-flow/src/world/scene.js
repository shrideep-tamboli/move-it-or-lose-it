// The 3D stage: renderer, scene, lights and one chase camera per player.
import * as THREE from 'three';
import { TRACK_OFFSETS, CAMERA_VIEW } from '../config.js';

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setScissorTest(true);   // lets us draw several viewports (split screen)

export const scene = new THREE.Scene();
const SKY = 0xa7d8ff;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 45, 150);   // far things fade into the sky

scene.add(new THREE.HemisphereLight(0xffffff, 0x5a6470, 2.2));
const sun = new THREE.DirectionalLight(0xfff2dd, 2.4);
sun.position.set(6, 12, 6);
scene.add(sun);

// One camera per player, each placed behind its own track.
export const cameras = TRACK_OFFSETS.map((ox) => {
  const cam = new THREE.PerspectiveCamera(CAMERA_VIEW.fov, 1, 0.1, 400);
  cam.position.set(ox, CAMERA_VIEW.y, CAMERA_VIEW.z);
  cam.lookAt(ox, 1.3, -9);
  return cam;
});

export function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = (w / cameras.length) / h;
  for (const cam of cameras) {
    cam.aspect = aspect;
    cam.fov = aspect < CAMERA_VIEW.narrowBelow ? CAMERA_VIEW.narrowFov : CAMERA_VIEW.fov;  // narrow views need a wider lens
    cam.updateProjectionMatrix();
  }
}

// Draw the scene once per camera, each into its own slice of the screen.
export function render() {
  const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  const slice = Math.floor(w / cameras.length);
  cameras.forEach((cam, i) => {
    const x = i * slice, vw = i === cameras.length - 1 ? w - x : slice;
    renderer.setViewport(x, 0, vw, h);
    renderer.setScissor(x, 0, vw, h);
    renderer.render(scene, cam);
  });
}
