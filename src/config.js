// All the numbers that define how the game feels, in one place.
import { store } from './utils.js';

// ---- How many players this page is for (set by <body data-players="..."> in the HTML) ----
export const PLAYER_COUNT = document.body.dataset.players === '2' ? 2 : 1;

// ---- Track layout (world units are roughly metres) ----
export const LANE_X = [-2.2, 0, 2.2];          // x position of the left, middle and right lanes
export const TRACK_W = 9;
export const SCENERY_SPAN = 210;               // length of the recycled strip of buildings/lamps
// Every player runs on their own copy of the course. In 2-player mode the copies sit far apart.
export const TRACK_OFFSETS = PLAYER_COUNT === 2 ? [-70, 70] : [0];

// ---- Runner body + physics ----
export const PLAYER_H = 1.8, DUCK_H = 0.85, PLAYER_W = 0.8, PLAYER_D = 0.6;
export const LANE_HIT = PLAYER_W / 2 + 0.75;   // how close sideways counts as "in the obstacle's lane"
export const JUMP_V = 9.2;                     // upward speed at take-off
export const GRAVITY = 25;

// ---- Ramps + train roofs ----
export const ROOF_Y = 3.0;                     // height of a train roof (you can run on it)
export const RAMP_LEN = 7.5;                   // length of the ramp that leads up to a roof
export const STEP_UP = 0.6;                    // a surface this much above your feet still counts as "ground"

// ---- Power-ups (seconds they last) ----
export const POWERUPS = {
  magnet:   { time: 9,   label: 'Magnet' },
  sneakers: { time: 10,  label: 'Super jump' },
  jetpack:  { time: 6.5, label: 'Jetpack' },
  board:    { time: 14,  label: 'Hoverboard' },
  star:     { time: 10,  label: 'Double score' },
};
// Hoverboards you carry and ride on demand (raise a hand, or press E / Shift): one to start each run,
// another every `every` metres, up to `max`.
export const BOARD_STASH = { start: 1, every: 500, max: 3 };
export const JET_Y = 6.4;                      // flying height with the jetpack
export const SUPER_JUMP = 1.42;                // jump speed multiplier with sneakers (high enough to reach a roof)


// ---- Speed ----
export const START_SPEED = 12, MAX_SPEED = 26, ACCEL = 0.11;
export const VIEW_AHEAD = 190;                 // how far ahead obstacles are generated

// ---- Players ----
export const NAMES = ['P1', 'P2'];
export const COLORS = ['#53b8ff', '#ff5fa2'];

// ---- Characters (3D models in assets/characters.glb) ----
export const CHARACTERS = [
  { id: 'Kai', tag: 'Cap kid', color: '#2b7f74' },
  { id: 'Mia', tag: 'Beanie queen', color: '#c9566e' },
  { id: 'Dex', tag: 'Specs', color: '#2d5aa8' },
  { id: 'Zip', tag: 'Goggle boy', color: '#5a43b5' },
];
export const chosenCharacters = (() => {
  const saved = store.get('bodyrush.chars', []);
  const ids = CHARACTERS.map(c => c.id);
  return Array.from({ length: PLAYER_COUNT }, (_, i) => (ids.includes(saved[i]) ? saved[i] : ids[i]));
})();
export function saveCharacters() { store.set('bodyrush.chars', chosenCharacters); }

// ---- Chase camera ----
export const CAMERA_VIEW = PLAYER_COUNT === 2
  ? { fov: 66, narrowFov: 80, narrowBelow: 0.9, y: 4.0, z: 7.6, yFollow: 0.2, lookFollow: 0.15 }
  : { fov: 62, narrowFov: 78, narrowBelow: 1.0, y: 3.8, z: 7.0, yFollow: 0.25, lookFollow: 0.2 };

// ---- Webcam + pose model (MediaPipe Pose Landmarker, runs in the browser) ----
export const WEBCAM_SIZE = PLAYER_COUNT === 2 ? { width: 960, height: 540 } : { width: 640, height: 480 };
export const MEDIAPIPE = {
  module: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
  wasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  model: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};

// ---- Motion sensitivity (in shoulder-widths; adjustable with the sliders, saved per browser) ----
// The squat line used to be 0.45, which a quick knee-bend before a jump could reach. It is now 0.65.
// Anyone with the old saved value gets the new one once (settings version 2).
const savedSettings = store.get('bodyrush.settings', {});
if (savedSettings.v !== 2) { delete savedSettings.duckT; savedSettings.v = 2; }
export const settings = Object.assign(
  { laneT: 0.55, jumpT: 0.2, duckT: 0.65, v: 2 },
  savedSettings,
);
export function saveSettings() { store.set('bodyrush.settings', settings); }
