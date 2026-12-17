// The heads-up display: score/coins/distance numbers and the action "chips" under each player.
import { PLAYER_COUNT } from '../config.js';
import { game } from '../game/state.js';
import { runners } from '../game/runner.js';
import { records } from '../game/game.js';
import { people } from '../vision/tracking.js';
import { $ } from '../utils.js';

function setText(id, value) {
  const el = $(id);
  if (el && el.textContent !== String(value)) el.textContent = value;
}

export function updateHud() {
  setText('score', game.score);
  setText('best', Math.max(records.best, game.score));
  setText('distV', Math.floor(game.d));
  for (const r of runners) setText('coins' + r.i, r.coins);
}

// Light up L / MID / R, JUMP and DUCK so players can see what the camera thinks they're doing.
export function updateChips(now) {
  for (const p of people) {
    const box = $('chips' + p.i);
    if (!box) continue;
    const tracking = p.base && p.present;
    for (const chip of box.children) {
      const k = chip.dataset.chip;
      const on = tracking && (k === 'jump' ? now < p.jumpFlashUntil : k === 'duck' ? p.duck : Number(k) === p.lane);
      chip.classList.toggle('on', !!on);
      chip.classList.toggle('gone', game.mode === 'camera' && !!p.base && !p.present);
    }
  }
  const tag = $('camtag');
  if (!tag) return;
  if (PLAYER_COUNT === 2) tag.textContent = `${people.filter(p => p.present).length} of 2 players detected`;
  else tag.textContent = !people[0].present ? 'no person detected' : people[0].base ? 'tracking' : 'calibrating';
}
