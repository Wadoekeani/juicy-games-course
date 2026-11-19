// What danger looks like: bite telegraph, boss landing spot, cherry fuse. Shared tuning values and small utilities.
// This file doesn't know the fruit list and doesn't draw anything; it only answers whether this fruit should look dangerous right now, and how dangerous,
// so fruit-art.js (draws the fruit) and telegraph.js (draws the circles on the ground) can both import it safely.
//
// This lesson's rule: red is only for danger. Only things that hurt you use red; friendly effects never do.
// This rule comes from player feedback on the shipped game: "I can't tell why I lost health."

import { juice } from './juice.js';
import { clamp } from './util.js';
import { flashEnabled } from './settings.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const TELEGRAPH = {
  biteWindup: 0.45, // Windup time before a normal fruit bites, in seconds. Must match BITE_WINDUP in fruits.js (the boss uses its own 0.6, see FRUIT_TYPES)
  biteGrow: 0.26, // How much the fruit swells by the end of the windup: up to 1.26 times (shipped: .26)
  biteShake: 2.5, // How much the fruit shakes by the end of the windup, in units (shipped: ±2.5)
  redFrom: 0.3, // How red the red silhouette is at the start, 0 to 1 (shipped: .3)
  redGain: 0.6, // How much redder it gets as the bite gets closer (shipped: .6), reddest is 0.9
  redPulse: 18, // Speed of the red flicker, radians/s (shipped: 34)
  ringExtra: 14, // How much bigger the ring at its feet is than the fruit radius (shipped: 14)
  ringBase: 0.12, // Opacity of the ring's base color (shipped: .12, plus .2 × progress)
  ringFill: 0.5, // The layer where the ring fills from the center outward (shipped: .5)
  ringLine: 3, // Thickness of the ring outline (shipped: 3)
  markSize: 1, // Size multiplier of the exclamation mark overhead (shipped: 1; the boss scales it up automatically)
  markPulse: 30, // Speed of the exclamation mark pulse, radians/s (shipped: 30)
  bossRing: 150, // Radius of the boss landing ring, must match SLAM_RADIUS in boss.js
  cherryRing: 100, // Radius of the red ring on the ground once a cherry ignites, must match the explosion radius 100 (see blowUp in fruits.js)
  cherryAlpha: [0.12, 0.1], // Opacity of the cherry's red ring: base + pulse amount (shipped: .12 + .1 × sin)
  cherryPulse: 18, // Speed of the cherry ring pulse, radians/s (shipped: 30)
  flashHz: 16, // How many times per second an ignited cherry switches between red and white, so 8 full blinks a second (shipped: 16)
  lineLife: 0.4, // How long the red line from the attacker to the blender stays after a bite, in seconds
  lineWidth: 7, // How thick the red line is at first, getting thinner after that
};

// This file's own clock: only accumulates the elapsed passed in by the main loop, doesn't touch system time
export const warnClock = { time: 0 };

export function tickWarnClock(elapsed) {
  warnClock.time += elapsed;
}

// How far along the bite windup is: 0 not winding up, 1 about to bite
export function biteProgress(fruit) {
  if (!juice.readable || fruit.biteTime <= 0) return 0;
  const windup = fruit.type.biteWindup ?? TELEGRAPH.biteWindup;
  return clamp(1 - fruit.biteTime / windup, 0.001, 1); // At least 0.001: even the first frame counts as winding up
}

// Is this cherry yours right now? A cherry you hit away won't hurt you, so it doesn't use the danger color
export function isDangerousFuse(fruit) {
  return juice.readable && fruit.fuse > 0 && !fruit.friendly;
}

// Ignited cherry: flashes red and white; is this frame the white one?
export function fuseIsWhite(fruit) {
  return flashEnabled() && isDangerousFuse(fruit) && Math.floor(warnClock.time * TELEGRAPH.flashHz) % 2 === 0;
}

// Called before drawing the fruit: swells and trembles during the bite windup (origin at the fruit's center)
export function applyBiteTransform(ctx, fruit) {
  const k = biteProgress(fruit);
  if (k === 0) return;
  const grow = 1 + TELEGRAPH.biteGrow * k;
  const shake = TELEGRAPH.biteShake * k;
  const t = warnClock.time * 131 + fruit.walkPhase; // Stack sines for the shake, no random numbers
  ctx.translate(fruit.x + Math.sin(t) * shake, fruit.y + Math.cos(t * 1.3) * shake);
  ctx.scale(grow, grow);
  ctx.translate(-fruit.x, -fruit.y);
}

// Friendly things that used to be red (gems, the NEW tag, New Best, the star on the card icon): changed to orange, so they don't get mixed up with danger
const DANGER_REDS = new Set(['#ff3d5e', '#ff5d7e']);
export function friendlyColor(color) {
  return juice.readable && DANGER_REDS.has(color) ? '#ff9420' : color;
}
