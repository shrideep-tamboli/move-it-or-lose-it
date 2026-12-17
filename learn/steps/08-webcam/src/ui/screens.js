// The message cards: menu, loading, camera ready, paused, game over.
import { showCard } from './dom.js';

const MOVES = `
  <div class="moves">
    <div class="move"><b>⇆</b>Step left / right<br>to switch lanes</div>
    <div class="move"><b>⤒</b>Jump<br>over hurdles</div>
    <div class="move"><b>⤓</b>Duck / squat<br>to roll under gates</div>
  </div>`;

export function menu(error = '') {
  showCard(`
    <h1>Body <em>Rush</em></h1>
    <p>An endless rail runner you'll soon control with your whole body.</p>
    ${MOVES}
    <button class="btn primary" data-action="camera">Start with camera</button>
    <button class="btn" data-action="keyboard">Play with keyboard</button>
    <p class="note err">${error}</p>
    <p class="note">The camera feed stays in your browser — nothing is uploaded.</p>
  `);
}

export function loading(title, text, percent) {
  showCard(`<h2>${title}</h2><p>${text}</p><div class="bar"><i style="width:${percent}%"></i></div>`);
}

// Shown once the camera (and in step 9, the pose model) is running.
export function cameraReady(title, text) {
  showCard(`<h2>${title}</h2><p>${text}</p><button class="btn primary" data-action="keyboard">Play with keyboard</button>`);
}

export function paused() {
  showCard(`<h2>Paused</h2><p>Press <kbd>P</kbd> or the button to continue.</p><button class="btn primary" data-action="resume">Resume</button>`);
}

export function soloGameOver({ score, coins, best, isBest }) {
  showCard(`
    <h2>${isBest ? 'New best! 🎉' : 'Crashed!'}</h2>
    <div class="stats">
      <div><small>SCORE</small>${score}</div>
      <div><small>COINS</small>${coins}</div>
      <div><small>BEST</small>${best}</div>
    </div>
    <p class="note">or press <kbd>Space</kbd></p>
    <button class="btn primary" data-action="run">Run again</button>
  `);
}
