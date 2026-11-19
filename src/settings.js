// Player settings panel: shake strength, flash toggle, damage numbers toggle. Saved in the browser's localStorage.
// Why it exists: some people get motion sick, some are light-sensitive, some find the numbers too noisy. Juice is for the player to enjoy, not to be forced on them.
//
// Open the panel: the gear at the top right of the title screen, or press Esc or P on the title screen or in game (input and drawing are in settings-ui.js). The game pauses while it is open (main.js checks settingsHoldsFrame).
// Other modules ask only three questions: how much shake (shakeScale), flashes or not (flashEnabled), damage numbers or not (damageNumbersEnabled).

import { juice } from './juice.js';
import { clamp } from './util.js';

const STORAGE_KEY = 'juiceRiot.settings';
const DEFAULTS = { shake: 1, flash: true, damageNumbers: true }; // Shake 0 to 1 (1 is 100%)

export const settings = { ...DEFAULTS, ...load() };
export const panel = { open: false, row: 0, touched: false, dragging: false }; // touched: this frame's input was used up by the panel
export const where = { screen: 'title' }; // main.js tells us the current screen every frame

// Unreadable, corrupted, or blocked by the browser (private mode, privacy settings): none of that may break the game, always fall back to the defaults
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const out = {};
    if (Number.isFinite(saved?.shake)) out.shake = clamp(saved.shake, 0, 1);
    if (typeof saved?.flash === 'boolean') out.flash = saved.flash;
    if (typeof saved?.damageNumbers === 'boolean') out.damageNumbers = saved.damageNumbers;
    return out;
  } catch {
    return {};
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // If it can't be saved, so be it: this run follows the settings, next time it opens with the defaults
  }
}

// -- The three questions other modules ask (readable off = back to the previous lesson, settings have no effect) --
export const shakeScale = () => (juice.readable ? settings.shake : 1);
export const flashEnabled = () => !juice.readable || settings.flash;
export const damageNumbersEnabled = () => !juice.readable || settings.damageNumbers;

// -- Entry point for main.js --
export function setSettingsContext(state) {
  where.screen = state;
}

// Should the game stop this frame? The panel is open, or the panel just used the input (the click that closes the panel must not also start the game)
export function settingsHoldsFrame() {
  const held = panel.open || panel.touched;
  panel.touched = false;
  return held;
}

export const settingsOpen = () => panel.open;

// -- Actions on the panel --
export function setShake(value) {
  settings.shake = Math.round(clamp(value, 0, 1) * 10) / 10; // 10% per step
  save();
}

export function toggleRow(row) {
  if (row === 1) settings.flash = !settings.flash;
  if (row === 2) settings.damageNumbers = !settings.damageNumbers;
  save();
}

export function openPanel() {
  panel.open = true;
  panel.row = 0;
  panel.touched = true;
}

export function closePanel() {
  panel.open = false;
  panel.dragging = false;
  panel.touched = true;
}
