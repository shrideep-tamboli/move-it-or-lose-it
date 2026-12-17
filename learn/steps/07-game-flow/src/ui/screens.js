// The message cards: menu, paused, game over. Buttons use data-action="..." (handled in ui/input.js).
import { showCard } from './dom.js';

export function menu() {
  showCard(`
    <h1>Body <em>Rush</em></h1>
    <p>An endless rail runner. Dodge the trains, collect coins, and see how far you get.</p>
    <div class="moves">
      <div class="move"><b>← →</b>switch lanes</div>
      <div class="move"><b>↑</b>jump over hurdles</div>
      <div class="move"><b>↓</b>roll under gates</div>
    </div>
    <button class="btn primary" data-action="keyboard">Play</button>
    <p class="note">or press <kbd>Space</kbd></p>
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
