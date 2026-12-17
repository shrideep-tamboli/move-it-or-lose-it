// The heads-up display: the numbers drawn on top of the game.
import { game } from '../game/state.js';
import { runners } from '../game/runner.js';
import { records } from '../game/game.js';
import { $ } from '../utils.js';

function setText(id, value) {
  const el = $(id);
  if (el && el.textContent !== String(value)) el.textContent = value;
}

export function updateHud() {
  setText('score', game.score);
  setText('coins0', runners[0].coins);
  setText('best', Math.max(records.best, game.score));
}
