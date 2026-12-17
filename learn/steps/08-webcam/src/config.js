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

// ---- Speed ----
export const START_SPEED = 12, MAX_SPEED = 26, ACCEL = 0.11;
export const VIEW_AHEAD = 170;                 // how far ahead obstacles are generated

// ---- Players ----
export const NAMES = ['P1', 'P2'];
export const COLORS = ['#53b8ff', '#ff5fa2'];
export const MODEL_COLORS = PLAYER_COUNT === 2
  ? [
      { hoodie: 0x2a9df4, sleeve: 0x1f78bd, cap: 0xff7a1a, bag: 0xffd23f },
      { hoodie: 0xf0509a, sleeve: 0xc23a7a, cap: 0x38d97a, bag: 0x6a4cff },
    ]
  : [{ hoodie: 0x18b6a4, sleeve: 0x128c7f, cap: 0xff7a1a, bag: 0xff4f7b }];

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
export const settings = Object.assign(
  { laneT: 0.55, jumpT: 0.2, duckT: 0.45 },
  store.get('bodyrush.settings', {}),
);
export function saveSettings() { store.set('bodyrush.settings', settings); }
