// The game flow. Step 6: run → crash → press Space to run again.
// (A menu, countdown, pause and best score come in step 7.)
import { START_SPEED, MAX_SPEED, ACCEL } from '../config.js';
import { game } from './state.js';
import { runners, resetRunner, updateRunner, jump } from './runner.js';
import { resetCourse, spawn, cleanup } from './course.js';
import { hitsObstacle, collectCoins } from './collisions.js';
import { scrollWorld } from '../world/environment.js';
import { sfx, unlockAudio } from '../audio.js';
import { showCard, hideCard } from '../ui/dom.js';

export function resetRun() {
  resetCourse();
  game.d = 0;
  game.speed = START_SPEED;
  game.score = 0;
  for (const r of runners) resetRunner(r, 1);
  spawn();
}

export function startRun() {
  unlockAudio();
  hideCard();
  resetRun();
  game.state = 'playing';
}

// Space / Enter: start if we're waiting, jump if we're running.
export function primaryAction() {
  if (game.state === 'menu' || game.state === 'over') startRun();
  else if (game.state === 'playing') jump(runners[0]);
}

function crash(crashedRunners) {
  game.state = 'crashed';
  game.crashT = 0;
  for (const r of crashedRunners) { r.crashed = true; r.vy = 5; r.rollT = 0; r.shake = 0.6; }
  sfx.crash();
}

// Called once per frame by main.js.
export function update(dt) {
  for (const r of runners) updateRunner(r, dt);

  if (game.state === 'playing') {
    game.speed = Math.min(MAX_SPEED, game.speed + ACCEL * dt);
    const dz = game.speed * dt;
    game.d += dz;
    scrollWorld(dz);
    spawn();
    const crashed = runners.filter(hitsObstacle);
    if (crashed.length) crash(crashed);
    else runners.forEach(collectCoins);
    cleanup();
    game.score = Math.floor(game.d) + runners[0].coins * 10;   // 1 point per metre, 10 per coin
  }

  if (game.state === 'crashed') {
    game.crashT += dt;
    if (game.crashT > 1.2) {    // let the fall animation play first
      game.state = 'over';
      showCard(`<h2>Crashed!</h2>
        <div class="stats"><div><small>SCORE</small>${game.score}</div><div><small>COINS</small>${runners[0].coins}</div></div>
        <p>Press <kbd>Space</kbd> to run again</p>`);
    }
  }
}
