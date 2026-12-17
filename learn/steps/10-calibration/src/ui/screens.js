// The message cards: menu, loading, calibration, calibrated, paused, game over.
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

export function calibration() {
  showCard(`
    <h2>Calibrating</h2>
    <p>Stand <strong>about 2 metres back</strong>, in the <strong>middle</strong> of the camera view,
       with your head and shoulders (ideally down to your knees) visible. Leave room to step left and right.</p>
    <p id="cst0"><strong>Stand still…</strong></p>
    <div class="bar"><i id="cbar0"></i></div>
  `);
}

// After calibration: the lines on the camera preview now show your lanes and the jump/duck heights.
export function calibrated({ offCenter }) {
  showCard(`
    <h2>You're calibrated ✓</h2>
    ${offCenter ? `<p class="err">You're quite far to the ${offCenter} of the frame. Press <kbd>C</kbd> to recalibrate nearer the middle.</p>` : ''}
    <p>Look at the camera preview: the <strong>dashed lines</strong> split it into your three lanes,
       the <strong style="color:#38d97a">green line</strong> is how high your shoulders must go to jump,
       and the <strong style="color:#ff9f40">orange line</strong> is how low to duck.</p>
    <p>Body control is the next step — for now, play with the keyboard.</p>
    <button class="btn primary" data-action="run">Play with keyboard</button>
    <button class="btn" data-action="recalibrate">Recalibrate</button>
  `);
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
