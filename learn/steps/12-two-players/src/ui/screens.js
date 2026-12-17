// The message cards: menu, loading, calibration, ready, paused, player lost, game over.
// Buttons use data-action="..." and are handled in ui/input.js.
import { PLAYER_COUNT, NAMES, COLORS } from '../config.js';
import { showCard } from './dom.js';

const DUO = PLAYER_COUNT === 2;
const who = (i) => `<span style="color:${COLORS[i]}">${NAMES[i]}</span>`;
const MOVES = (side = 'Step left / right<br>to switch lanes', up = 'Jump<br>over hurdles', down = 'Duck / squat<br>to roll under gates') => `
  <div class="moves">
    <div class="move"><b>⇆</b>${side}</div>
    <div class="move"><b>⤒</b>${up}</div>
    <div class="move"><b>⤓</b>${down}</div>
  </div>`;
const handBars = () => DUO
  ? `<div class="pair" style="margin:4px 0">
       <div><div class="who p1">P1</div><div class="bar p1"><i id="hands0"></i></div></div>
       <div><div class="who p2">P2</div><div class="bar p2"><i id="hands1"></i></div></div>
     </div>`
  : `<div class="bar"><i id="hands0"></i></div>`;

export function menu(error = '') {
  showCard(DUO ? `
    <h1>Body <em>Rush</em> Duo</h1>
    <p>Two players, one camera. Race side by side — <strong>the first one to crash loses.</strong></p>
    ${MOVES()}
    <p>Stand next to each other, about 2.5 m from the camera, with an arm's length or more between you.
       Whoever is on the <strong style="color:var(--p1)">left is P1</strong>, on the <strong style="color:var(--p2)">right is P2</strong>.
       Don't swap places mid-race.</p>
    <button class="btn primary" data-action="camera">Start with camera</button>
    <button class="btn" data-action="keyboard">Play with keyboard</button>
    <a class="btn" href="index.html">1-player mode</a>
    <p class="note err">${error}</p>
    <p class="note">The camera feed is analysed locally in your browser — nothing is uploaded.</p>
  ` : `
    <h1>Body <em>Rush</em></h1>
    <p>An endless rail runner you control with your whole body.</p>
    ${MOVES()}
    <p>Dodge the trains, collect coins, and see how far you get.</p>
    <button class="btn primary" data-action="camera">Start with camera</button>
    <button class="btn" data-action="keyboard">Play with keyboard</button>
    <a class="btn" href="duo.html">2-player mode</a>
    <p class="note err">${error}</p>
    <p class="note">The camera feed is analysed locally in your browser — nothing is uploaded.</p>
  `);
}

export function loading(title, text, percent) {
  showCard(`<h2>${title}</h2><p>${text}</p><div class="bar"><i style="width:${percent}%"></i></div>`);
}

export function calibration() {
  showCard(DUO ? `
    <h2>Calibrating both players</h2>
    <p>Stand <strong>side by side</strong> about 2.5 m back, with space between you to step sideways.
       Shoulders (ideally down to the knees) visible. <strong>Hold still.</strong></p>
    <div class="pair">
      <div><div class="who p1">P1 · left</div><div class="st" id="cst0">Looking…</div><div class="bar p1"><i id="cbar0"></i></div></div>
      <div><div class="who p2">P2 · right</div><div class="st" id="cst1">Looking…</div><div class="bar p2"><i id="cbar1"></i></div></div>
    </div>
    <p class="note" id="calibWarn"></p>
  ` : `
    <h2>Calibrating</h2>
    <p>Stand <strong>about 2 metres back</strong>, in the <strong>middle</strong> of the camera view,
       with your head and shoulders (ideally down to your knees) visible. Leave room to step left and right.</p>
    <p id="cst0"><strong>Stand still…</strong></p>
    <div class="bar"><i id="cbar0"></i></div>
  `);
}

export function ready({ offCenter }) {
  showCard(`
    <h2>${DUO ? 'Both players calibrated ✓' : "You're calibrated ✓"}</h2>
    ${offCenter ? `<p class="err">You're quite far to the ${offCenter} of the frame — side-steps may go out of view. Press <kbd>C</kbd> to recalibrate nearer the middle.</p>` : ''}
    ${MOVES('Step sideways<br>(where you stand = your lane)', 'Hop up', 'Squat down')}
    <p>Try it now — ${DUO ? 'each runner copies its player' : 'the runner copies you'}.</p>
    <p><strong>${DUO ? 'Both players raise both hands' : 'Raise both hands'}</strong> above your head${DUO ? 's' : ''} to start</p>
    ${handBars()}
    <p class="note">or press <kbd>Space</kbd></p>
  `);
}

export function paused() {
  showCard(`<h2>Paused</h2><p>Press <kbd>P</kbd> or the button to continue.</p><button class="btn primary" data-action="resume">Resume</button>`);
}

export function lost(missing) {
  showCard(DUO
    ? `<h2>Where did ${missing.map(who).join(' and ')} go?</h2>
       <p>Both players need to be in view. Step back into the camera frame to keep racing.</p>`
    : `<h2>Where did you go?</h2><p>Step back into the camera view to keep running.</p>`);
}

export function soloGameOver({ score, coins, best, isBest, camera }) {
  showCard(`
    <h2>${isBest ? 'New best! 🎉' : 'Crashed!'}</h2>
    <div class="stats">
      <div><small>SCORE</small>${score}</div>
      <div><small>COINS</small>${coins}</div>
      <div><small>BEST</small>${best}</div>
    </div>
    ${camera ? `<p><strong>Raise both hands</strong> above your head to run again</p>${handBars()}` : ''}
    <p class="note">or press <kbd>Space</kbd></p>
    <button class="btn primary" data-action="run">Run again</button>
    ${camera ? '<button class="btn" data-action="recalibrate">Recalibrate</button>' : ''}
  `);
}

export function duoGameOver({ losers, coins, wins, distance, camera }) {
  const headline = losers.length === 2 ? "It's a draw! 🤝" : `${who(losers[0] === 0 ? 1 : 0)} wins! 🏆`;
  const stat = (i) => `
    <div>
      <div class="who" style="color:${COLORS[i]}">${NAMES[i]} ${losers.includes(i) ? '<span class="lose">· crashed</span>' : '<span class="win">· survived</span>'}</div>
      <div class="num">${coins[i]} <small>COINS</small></div>
      <small>MATCH WINS: ${wins[i ? 'p2' : 'p1']}</small>
    </div>`;
  showCard(`
    <h2>${headline}</h2>
    <p>Distance: <strong>${distance} m</strong></p>
    <div class="stats versus">${stat(0)}${stat(1)}</div>
    ${camera ? `<p><strong>Both players raise both hands</strong> to race again</p>${handBars()}` : ''}
    <p class="note">or press <kbd>Space</kbd></p>
    <button class="btn primary" data-action="run">Race again</button>
    ${camera ? '<button class="btn" data-action="recalibrate">Recalibrate</button>' : ''}
    <button class="btn" data-action="resetWins">Reset wins</button>
  `);
}
