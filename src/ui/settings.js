// The "Motion sensitivity" panel: three sliders that change the thresholds in config.settings.
import { settings, saveSettings, PLAYER_COUNT } from '../config.js';
import { $ } from '../utils.js';

const SLIDERS = [
  { key: 'laneT', label: 'Side-step distance', min: 0.25, max: 1.4, step: 0.05 },
  { key: 'jumpT', label: 'Jump height needed', min: 0.08, max: 0.6, step: 0.02 },
  { key: 'duckT', label: 'Duck depth needed', min: 0.2, max: 1.2, step: 0.05 },
];

export function buildSettingsPanel() {
  const panel = $('settings');
  panel.innerHTML = `
    <summary>Motion sensitivity</summary>
    ${SLIDERS.map(s => `
      <label class="row"><span>${s.label}</span><span id="v_${s.key}"></span>
        <input type="range" id="s_${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" /></label>`).join('')}
    <p class="hint">Measured in shoulder-widths, so they work at any distance from the camera${PLAYER_COUNT === 2 ? ' (applies to both players)' : ''}. Lower = more sensitive.</p>
    <button class="btn" data-action="recalibrate" style="width:100%;margin:10px 0 2px">Recalibrate (C)</button>`;
  for (const { key } of SLIDERS) {
    const input = $('s_' + key), label = $('v_' + key);
    input.value = settings[key];
    label.textContent = (+settings[key]).toFixed(2);
    input.addEventListener('input', () => {
      settings[key] = +input.value;
      label.textContent = (+input.value).toFixed(2);
      saveSettings();
    });
  }
}
