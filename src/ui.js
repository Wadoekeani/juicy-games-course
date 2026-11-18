// The one entry point for all the UI juice: damage numbers, callouts and banners, HUD animation, level-up screen, confetti.
// main.js only knows this file: stepUi is called every simulation step, updateUi every frame, drawUiWorld and drawUiScreen when drawing.
// Whether anything moves depends on juice.ui (a one-line toggle); when it is off, nothing is drawn here.

import { juice } from './juice.js';
import { resetUiClock, tickUiClock } from './ui-clock.js';
import { damageTexts, resetDamageTexts, updateDamageTexts, drawDamageTexts } from './damage-text.js';
import { callouts, resetCallouts, watchScore, updateCallouts, drawCallouts } from './callout.js';
import { resetHudFx, updateHudFx } from './hud-fx.js';
import { confettiPieces, resetConfetti, updateConfetti, drawConfetti } from './confetti.js';
import { resetLevelUpExit, updateLevelUpExit } from './levelup-fx.js';
import { drawLevelUpExit } from './screens.js';

// Start of a run: reset everything to zero
export function resetUi() {
  resetUiClock();
  resetDamageTexts();
  resetCallouts();
  resetHudFx();
  resetConfetti();
  resetLevelUpExit();
}

// Every simulation step (dt seconds really passed in the game)
export function stepUi(dt) {
  tickUiClock(dt);
  watchScore(); // Has the combo or multi-smash crossed a threshold
}

// Every frame (elapsed seconds really passed, keeps going during hit stop)
export function updateUi(elapsed) {
  updateDamageTexts(elapsed);
  updateCallouts(elapsed);
  updateHudFx(elapsed);
  updateConfetti(elapsed);
  updateLevelUpExit(elapsed);
}

// UI in the world (shakes with the camera): drawn on top of the particles
export function drawUiWorld(ctx) {
  if (juice.ui) drawDamageTexts(ctx);
}

// UI on the screen layer: drawn on top of the HUD and the level-up screen
export function drawUiScreen(ctx) {
  if (!juice.ui) return;
  drawLevelUpExit(ctx);
  drawCallouts(ctx);
  drawConfetti(ctx);
}

// Tests and recording tools use this to count how many are on screen right now
export const uiState = {
  damageTexts,
  callouts,
  confettiPieces,
};
