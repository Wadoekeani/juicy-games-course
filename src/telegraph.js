// Telegraph: dangerous things tell you first. Everything is red, and only danger uses red.
//   - Fruit about to bite: the red ring at its feet fills from the center out (full = bite), a pulsing exclamation mark overhead
//   - Boss standing still to telegraph: a red circle of radius 150 on the ground at the landing spot
//   - The moment of the bite: a red line from the attacker to the blender
// The fruit itself turning red and swelling is in fruit-art.js; this whole module only reads game state and listens for events, and never touches gameplay.

import { on } from './events.js';
import { juice } from './juice.js';
import { blender } from './blender.js';
import { WARN } from './boss.js';
import { INK } from './art.js';
import { clamp, TAU } from './util.js';
import { TELEGRAPH, warnClock, biteProgress, isDangerousFuse } from './warn-look.js';
import { flashEnabled } from './settings.js';

const RED = '255, 61, 94'; // The shipped game's danger red #ff3d5e

let hurtLine = null; // { x, y, age }: the attacker's position, and how long this line has been showing
const bossWarnTotal = new WeakMap(); // How long this boss telegraph lasts in total (shorter when enraged), noted the first time we see it

export function resetTelegraph() {
  hurtLine = null;
}

// Every frame: the red line gets a bit older
export function updateTelegraph(elapsed) {
  if (!hurtLine) return;
  hurtLine.age += elapsed;
  if (hurtLine.age >= TELEGRAPH.lineLife) hurtLine = null;
}

// Hurt: the source is the fruit that hurt you (a bite or a boss slam), or the position of an explosion; both have x and y
on('hurt', (source) => {
  if (juice.readable) hurtLine = { x: source.x, y: source.y, age: 0 };
});

// A red ring that fills up: base color, fill growing from the center outward, dashed outline
function drawFillingRing(ctx, x, y, radius, k) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = `rgba(${RED}, ${TELEGRAPH.ringBase + 0.2 * k})`;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, radius * k, 0, TAU);
  ctx.fillStyle = `rgba(${RED}, ${TELEGRAPH.ringFill})`;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = TELEGRAPH.ringLine;
  ctx.strokeStyle = `rgba(${RED}, 0.9)`;
  ctx.stroke();
  ctx.restore();
}

// How far along the boss telegraph is: the first time we see it, remember the remaining time as the total length
function bossProgress(boss) {
  if (!bossWarnTotal.has(boss)) bossWarnTotal.set(boss, boss.phaseTime);
  return clamp(1 - boss.phaseTime / bossWarnTotal.get(boss), 0.001, 1);
}

// Red rings on the ground: drawn under the fruit (main.js calls it before drawFruits)
export function drawGroundWarnings(ctx, fruits) {
  if (!juice.readable) return;
  for (const fruit of fruits) {
    if (fruit.dead || fruit.fallTime > 0) continue;
    const k = biteProgress(fruit);
    if (k > 0) drawFillingRing(ctx, fruit.x, fruit.y, fruit.radius + TELEGRAPH.ringExtra, k);
    if (fruit.type.boss && fruit.phase === WARN) drawFillingRing(ctx, fruit.landX, fruit.landY, TELEGRAPH.bossRing, bossProgress(fruit));
    if (isDangerousFuse(fruit)) drawFuseDisc(ctx, fruit);
  }
}

// Cherry ignites: the whole blast area turns red and flickers
function drawFuseDisc(ctx, fruit) {
  const [base, swing] = TELEGRAPH.cherryAlpha;
  ctx.beginPath();
  ctx.arc(fruit.x, fruit.y, TELEGRAPH.cherryRing, 0, TAU);
  ctx.fillStyle = `rgba(${RED}, ${base + (flashEnabled() ? 1 : 0) * swing * Math.sin(warnClock.time * TELEGRAPH.cherryPulse)})`;
  ctx.fill();
}

// Exclamation mark overhead: a red triangle with a white exclamation mark inside
function drawExclamation(ctx, fruit, k) {
  const size = TELEGRAPH.markSize * (fruit.radius > 60 ? 1.8 : 1); // The boss is big, so the exclamation mark is bigger too
  const pulse = size * (1 + 0.15 * Math.sin(warnClock.time * TELEGRAPH.markPulse));
  ctx.save();
  ctx.translate(fruit.x, fruit.y - fruit.radius * (1 + TELEGRAPH.biteGrow * k) - 16 * size);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(13, 10);
  ctx.lineTo(-13, 10);
  ctx.closePath();
  ctx.fillStyle = '#ff3d5e';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-1.8, -5, 3.6, 9); // The bar of the exclamation mark
  ctx.fillRect(-1.8, 6, 3.6, 3); // The dot of the exclamation mark
  ctx.restore();
}

// The red bite line: from the attacker to the blender, thick at first, then thinner and fainter, gone after TELEGRAPH.lineLife seconds
function drawHurtLine(ctx) {
  const p = hurtLine.age / TELEGRAPH.lineLife;
  ctx.save();
  ctx.globalAlpha = 1 - p * p;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hurtLine.x, hurtLine.y);
  ctx.lineTo(blender.x, blender.y);
  const width = TELEGRAPH.lineWidth * (1 - 0.7 * p);
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 5;
  ctx.stroke();
  ctx.strokeStyle = '#ff3d5e';
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

// Things on top of the fruit: exclamation marks, red lines (main.js calls it after the fruit and the blender are both drawn)
export function drawAboveWarnings(ctx, fruits) {
  if (!juice.readable) return;
  for (const fruit of fruits) {
    const k = biteProgress(fruit);
    if (k > 0 && !fruit.dead) drawExclamation(ctx, fruit, k);
  }
  if (hurtLine) drawHurtLine(ctx);
}
