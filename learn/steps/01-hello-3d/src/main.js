// Step 1: a 3D scene and a game loop.
// The game loop is a function the browser calls about 60 times a second (requestAnimationFrame).
// Each call we update things a little, then draw a new picture.
import * as THREE from 'three';
import { scene, resize, render } from './world/scene.js';

// A spinning test cube where the runner will stand, and a strip of ground.
const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x18b6a4 }));
cube.position.set(0, 1, 0);
scene.add(cube);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 200), new THREE.MeshLambertMaterial({ color: 0x7d7266 }));
ground.rotation.x = -Math.PI / 2;   // planes start standing up; lay it flat
ground.position.z = -90;            // stretch it away from the camera
scene.add(ground);

window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);   // seconds since the last frame
  last = now;
  cube.rotation.y += dt * 1.5;   // turn 1.5 radians per second, however fast the computer is
  cube.rotation.x += dt * 0.7;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
