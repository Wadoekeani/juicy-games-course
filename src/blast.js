// Lesson 6 homework solution: cherry explosion - leave a big scorch mark on the floor, and add a shockwave ring that expands very fast.
//
// A ring is a thing in the world (it uses the simulation dt), and has only 6 fields: center, start radius, end radius, life, color, width.
// The radius expands with easeOutCubic: it rushes out fast at first and slowly comes to a stop, which gives the "boom" feel (shipped: 08_render.js:120).

import { on } from './events.js';
import { juice } from './juice.js';
import { scorch } from './stains.js';
import { INK } from './art.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const BLAST = {
  scorchRadius: 48, // scorch mark radius; the explosion range is 108, the scorch is a bit smaller (added in the tutorial edition; a juice puddle is about 13; it was 64, but by minute 4 it covered too much floor, so it was shrunk after measuring)
  rings: [
    { from: 14, to: 150, life: 0.3, width: 10, color: '#ffe23f' }, // yellow shockwave, fast and big (shipped: r0 = radius × .6, r1 = radius × 2.5, life .26; the tutorial edition makes it reach past the blast itself, 150 against about 100)
    { from: 10, to: 100, life: 0.22, width: 6, color: '#ff9420' }, // orange inner ring, starts at the same moment but is smaller and disappears earlier
  ],
};

const rings = [];

export function resetBlast() {
  rings.length = 0;
}

export function updateBlast(dt) {
  if (!juice.particles) return;
  for (const ring of rings) ring.t += dt;
  for (let i = rings.length - 1; i >= 0; i--) {
    if (rings[i].t >= rings[i].life) rings.splice(i, 1);
  }
}

export function drawBlast(ctx) {
  if (!juice.particles) return;
  for (const ring of rings) {
    const k = ring.t / ring.life;
    const eased = 1 - (1 - k) ** 3; // easeOutCubic
    const width = Math.max(1, ring.width * (1 - k)); // thinner as it spreads
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.from + (ring.to - ring.from) * eased, 0, Math.PI * 2);
    ctx.strokeStyle = INK; // stroke a dark outline first: a bright ring would be invisible on the light floor
    ctx.lineWidth = width + 6;
    ctx.stroke();
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

on('explode', (x, y) => {
  if (!juice.particles) return;
  scorch(x, y, BLAST.scorchRadius);
  for (const ring of BLAST.rings) rings.push({ x, y, t: 0, ...ring });
});
