// The message cards: menu, loading, calibration, ready, paused, player lost, game over.
// Buttons use data-action="..." and are handled in ui/input.js.
import { PLAYER_COUNT, NAMES, COLORS, CHARACTERS, chosenCharacters } from '../config.js';
import { assets } from '../world/assets.js';
import { showCard } from './dom.js';
import { graphics } from '../world/post.js';
import { musicEnabled } from '../audio.js';
import { voiceControls } from '../voice.js';

const DUO = PLAYER_COUNT === 2;
const who = (i) => `<span style="color:${COLORS[i]}">${NAMES[i]}</span>`;
const MOVES = (side = 'Step sideways to switch lanes', up = 'Hop to jump hurdles', down = 'Squat to roll under gates') => `
  <ul class="moves">
    <li><b>Step</b>${side.replace(/^Step\s*/i, '')}</li>
    <li><b>Hop</b>${up.replace(/^Hop\s*/i, '')}</li>
    <li><b>Squat</b>${down.replace(/^Squat\s*/i, '')}</li>
    <li><b>Hand up</b>to ride a hoverboard</li>
    <li><b>Arms out (T)</b>for 1 s to pause</li>
  </ul>`;
const SOLO_GUIDE = `
  <details class="note"><summary>How to play and controls</summary>
    <p>Step left or right to change lanes. Use ← / → or A / D on the keyboard.</p>
    <p>Hop over hurdles with ↑, W or Space. Squat under low gates with ↓ or S.</p>
    <p>Move around trains or follow a ramp onto the roof. Collect coins and glowing power-ups. Press P or Escape to pause. On camera, stretch both arms straight out to the sides (a T) for one second to pause, and again to resume.</p>
    <p>You carry hoverboards: one at the start and another every 500 m (up to three). Raise one hand above your head for half a second, or press E, to ride one. It takes one hit for you.</p>
  </details>`;
const quality = () => `
  <div class="quality" role="group" aria-label="Graphics quality">
    <span>Graphics</span>
    ${['low', 'high', 'ultra'].map(q => `<button class="seg${graphics.quality === q ? ' on' : ''}" data-action="quality" data-q="${q}" aria-pressed="${graphics.quality === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}
    <button class="seg${musicEnabled() ? ' on' : ''}" data-action="music" aria-pressed="${musicEnabled()}">Music ${musicEnabled() ? 'On' : 'Off'}</button>
  </div>`;
const handBars = () => DUO
  ? `<div class="pair" style="margin:4px 0">
       <div><div class="who p1">P1</div><div class="bar p1"><i id="hands0"></i></div></div>
       <div><div class="who p2">P2</div><div class="bar p2"><i id="hands1"></i></div></div>
     </div>`
  : `<div class="bar"><i id="hands0"></i></div>`;

// Character picker: one row of portraits per player. Clicking one swaps the runner straight away.
const picker = () => `<div class="pickwrap">${chosenCharacters.map((sel, p) => `
  <div class="picker">
    ${DUO ? `<div class="who p${p + 1}">${NAMES[p]}</div>` : ''}
    <div class="chars">${CHARACTERS.map(c => `
      <button class="char${c.id === sel ? ' on' : ''}" data-action="pick" data-player="${p}" data-char="${c.id}" style="--c:${c.color}" title="${c.tag}">
        ${assets.portraits[c.id] ? `<img src="${assets.portraits[c.id]}" alt="">` : '<i></i>'}<b>${c.id}</b>
      </button>`).join('')}
    </div>
  </div>`).join('')}</div>`;

let lastError = '';
export function menu(error = lastError) {
  lastError = error;
  showCard(DUO ? `
    <h1 class="title">Move it<br>or lose it</h1>
    <p class="lede">Two players, one camera, two trains of thought. Race side by side. <strong>First to crash loses.</strong></p>
    ${picker()}
    ${MOVES()}
    <p>Stand side by side about 2.5 m from the camera with an arm's length between you.
       <strong style="color:var(--p1)">Left is P1</strong>, <strong style="color:var(--p2)">right is P2</strong>.</p>
    <div class="actions">
      <button class="btn primary" data-action="camera">Race with camera</button>
      <button class="btn" data-action="keyboard">Race with keyboard</button>
      <a class="btn ghost" href="index.html">1 player</a>
    </div>
    ${quality()}
    ${voiceControls()}
    <p class="note err">${error}</p>
    <p class="note">The camera is read on this computer only. Nothing is uploaded.</p>
  ` : `
    <h1 class="title">Move it<br>or lose it</h1>
    <p class="lede">The train won't stop. Your body is the controller: step, hop and squat past it.</p>
    ${picker()}
    ${MOVES()}
    ${SOLO_GUIDE}
    <div class="actions">
      <button class="btn primary" data-action="camera">Play with camera</button>
      <button class="btn" data-action="keyboard">Play with keyboard</button>
      <a class="btn ghost" href="duo.html">2 players</a>
    </div>
    ${quality()}
    ${voiceControls()}
    <p class="note err">${error}</p>
    <p class="note">The camera is read on this computer only. Nothing is uploaded.</p>
  `, 'menu');
}

export function loadFailed() {
  showCard(`<h2>Couldn't load the 3D models</h2>
    <p>Open the game through a local web server (use the <strong>.command</strong> launcher on Mac or <strong>.bat</strong> on Windows, or run
    <kbd>python3 -m http.server 8765</kbd>) and visit <strong>http://localhost:8765</strong>. Opening the file directly won't work.</p>
    <p class="note">The 3D library loads from the internet the first time, so you need a connection.</p>`);
}

export function loading(title, text, percent) {
  showCard(`<h2>${title}</h2><p>${text}</p><div class="bar"><i style="width:${percent}%"></i></div>`);
}

export function calibration() {
  showCard(DUO ? `
    <h2>Calibrating both players</h2>
    <p>Stand <strong>side by side</strong> about 2.5 m back, with space between you to step sideways.
       Shoulders (ideally down to the knees) visible. <strong>Hold still.</strong></p>
    <p class="note">The game locks on to the two people nearest the camera; anyone else is ignored. Wrong person? Click the right one in the camera preview (left half = P1, right half = P2).</p>
    <div class="pair">
      <div><div class="who p1">P1 · left</div><div class="st" id="cst0">Looking…</div><div class="bar p1"><i id="cbar0"></i></div></div>
      <div><div class="who p2">P2 · right</div><div class="st" id="cst1">Looking…</div><div class="bar p2"><i id="cbar1"></i></div></div>
    </div>
    <p class="note" id="calibWarn"></p>
  ` : `
    <h2>Calibrating</h2>
    <p>Stand <strong>about 2 metres back</strong>, in the <strong>middle</strong> of the camera view,
       with your head and shoulders (ideally down to your knees) visible. Leave room to step left and right.</p>
    <p class="note">The game locks on to the person nearest the camera; anyone else is ignored. Wrong person? Click yourself in the camera preview.</p>
    <p id="cst0"><strong>Stand still…</strong></p>
    <div class="bar"><i id="cbar0"></i></div>
  `);
}

export function ready({ offCenter }) {
  showCard(`
    <h2>${DUO ? 'Both players calibrated' : "You're calibrated"}</h2>
    ${offCenter ? `<p class="err">You're quite far to the ${offCenter} of the frame — side-steps may go out of view. Press <kbd>C</kbd> to recalibrate nearer the middle.</p>` : ''}
    ${MOVES('Step sideways: where you stand is your lane', 'Hop up', 'Squat down')}
    <p>The game is now locked on to ${DUO ? 'you two' : 'you'} (including your clothing colours): other people in view are ignored. To switch, click the right person in the camera preview.</p>
    <p>To pause, stretch both arms straight out to the sides (a T) for one second.</p>
    <p>Try it now — ${DUO ? 'each runner copies its player' : 'the runner copies you'}.</p>
    <p><strong>${DUO ? 'Both players raise both hands' : 'Raise both hands'}</strong> above your head${DUO ? 's' : ''} to start</p>
    ${handBars()}
    <p class="note">or press <kbd>Space</kbd></p>
  `);
}

export function paused() {
  showCard(`<h2>Paused</h2><p>In camera mode, lower your arms, then hold the T (arms straight out to the sides) for one second to resume.</p>${voiceControls()}<button class="btn primary" data-action="resume">Resume</button>`);
}

export function lost(missing) {
  showCard(DUO
    ? `<h2>Where did ${missing.map(who).join(' and ')} go?</h2>
       <p>Both players need to be in view. Step back into the camera frame to keep racing.</p>`
    : `<h2>Where did you go?</h2><p>Step back into the camera view to keep running. Not being picked up? Click yourself in the camera preview.</p>`);
}

export function soloGameOver({ score, coins, best, isBest, camera, tip, summary }) {
  showCard(`
    <h2 class="big-h">${isBest ? 'New best' : 'You lost it'}</h2>
    <div class="stats">
      <div><small>SCORE</small>${score}</div>
      <div><small>COINS</small>${coins}</div>
      <div><small>BEST</small>${best}</div>
    </div>
    ${summary ? `<div class="crash-summary"><h3>Crash summary</h3>
      <p>${summary.name} in the ${summary.lane} lane at ${summary.distance} m. You were ${summary.action} at impact.</p>
      <p><strong>Next time</strong> ${summary.advice}</p></div>` : tip ? `<p class="note">Coach · ${tip}</p>` : ''}
    ${camera ? `<p><strong>Raise both hands</strong> above your head to run again</p>${handBars()}` : ''}
    <p class="note">or press <kbd>Space</kbd></p>
    <button class="btn primary" data-action="run">Run again</button>
    ${camera ? '<button class="btn" data-action="recalibrate">Recalibrate</button>' : ''}
    <button class="btn" data-action="menu">Change runner</button>
  `);
}

export function duoGameOver({ losers, coins, wins, distance, camera }) {
  const headline = losers.length === 2 ? "Dead heat" : `${who(losers[0] === 0 ? 1 : 0)} moved it`;
  const stat = (i) => `
    <div>
      <div class="who" style="color:${COLORS[i]}">${NAMES[i]} ${losers.includes(i) ? '<span class="lose">· crashed</span>' : '<span class="win">· survived</span>'}</div>
      <div class="num">${coins[i]} <small>COINS</small></div>
      <small>MATCH WINS: ${wins[i ? 'p2' : 'p1']}</small>
    </div>`;
  showCard(`
    <h2 class="big-h">${headline}</h2>
    <p>Distance: <strong>${distance} m</strong></p>
    <div class="stats versus">${stat(0)}${stat(1)}</div>
    ${camera ? `<p><strong>Both players raise both hands</strong> to race again</p>${handBars()}` : ''}
    <p class="note">or press <kbd>Space</kbd></p>
    <button class="btn primary" data-action="run">Race again</button>
    ${camera ? '<button class="btn" data-action="recalibrate">Recalibrate</button>' : ''}
    <button class="btn" data-action="resetWins">Reset wins</button>
    <button class="btn" data-action="menu">Change runners</button>
  `);
}
