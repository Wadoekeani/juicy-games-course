// The one entry point for readability: telegraphs and red lines (the low health vignette joins later in this lesson).
// main.js only knows this file: call updateReadable every frame, and drawReadable... when drawing.
// Whether anything moves depends entirely on juice.readable (a one-line switch); when it's off, nothing is drawn here.
// (The effect budget will live in budget.js and the player settings panel is in settings.js, each with its own entry point.)

import { tickWarnClock } from './warn-look.js';
import { resetTelegraph, updateTelegraph, drawGroundWarnings, drawAboveWarnings } from './telegraph.js';

export function resetReadable() {
  resetTelegraph();
}

// Every frame (real elapsed seconds): telegraph blinking and red line fading use real time, so they keep blinking during hit stop
export function updateReadable(elapsed) {
  tickWarnClock(elapsed);
  updateTelegraph(elapsed);
}

// The red circles on the ground: drawn under the fruit
export const drawReadableGround = drawGroundWarnings;

// Above the fruit: exclamation marks, red bite lines
export const drawReadableWorld = drawAboveWarnings;
