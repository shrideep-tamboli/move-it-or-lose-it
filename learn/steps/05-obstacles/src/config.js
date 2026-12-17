// Settings for the game: every tuning number in one place.
export const TRACK_OFFSETS = [0];   // one track, centred at x = 0
export const CAMERA_VIEW = { fov: 62, narrowFov: 78, narrowBelow: 1.0, y: 3.8, z: 7.0, yFollow: 0.25, lookFollow: 0.2 };

// ---- Track layout (world units are roughly metres) ----
export const LANE_X = [-2.2, 0, 2.2];   // x position of the left, middle and right lanes
export const TRACK_W = 9;
export const SCENERY_SPAN = 210;        // length of the recycled strip of buildings/lamps

// ---- Speed ----
export const START_SPEED = 12;          // units per second

// ---- The runner's colours ----
export const MODEL_COLORS = [{ hoodie: 0x18b6a4, sleeve: 0x128c7f, cap: 0xff7a1a, bag: 0xff4f7b }];

// ---- Jumping ----
export const JUMP_V = 9.2;    // upward speed at take-off
export const GRAVITY = 25;    // how fast upward speed is lost

// ---- Runner size (for collisions) ----
export const PLAYER_H = 1.8, DUCK_H = 0.85, PLAYER_W = 0.8, PLAYER_D = 0.6;
export const LANE_HIT = PLAYER_W / 2 + 0.75;   // how close sideways counts as "in the obstacle's lane"

// ---- Getting faster ----
export const MAX_SPEED = 26, ACCEL = 0.11;
export const VIEW_AHEAD = 170;                 // how far ahead obstacles are generated
