// How particles are drawn: one small function per kind of particle. particles.js decides "how they move", this decides "what they look like".

import { INK } from './art.js';
import { TAU } from './util.js';

// -- Drawing: one small function per kind of particle, k is "how much of its life is used" 0 to 1 --
function drawDrop(ctx, p, k) {
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * (1 - k * 0.35), 0, TAU); // slowly shrinks
  ctx.fill();
}

function drawChunk(ctx, p, k) {
  ctx.save();
  ctx.translate(p.x, p.y - p.z); // the higher off the ground, the higher it is drawn
  ctx.rotate(p.rotation);
  ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1; // fades out over the last 25%
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.roundRect(-p.radius, -p.radius * 0.7, p.radius * 2, p.radius * 1.4, p.radius * 0.4);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function drawDust(ctx, p, k) {
  ctx.fillStyle = `rgba(120, 100, 140, ${p.alpha * (1 - k)})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * (1 + k * 1.4), 0, TAU); // swells while fading out
  ctx.fill();
}

// Sparks: a short line along the velocity direction, getting fainter
function drawSpark(ctx, p, k) {
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = p.radius;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035 - 0.5);
  ctx.stroke();
  ctx.globalAlpha = 1; // restore after use: otherwise the juice drops drawn after the sparks turn translucent too
}

const DRAWERS = { drop: drawDrop, chunk: drawChunk, dust: drawDust, spark: drawSpark };

export function drawParticle(ctx, p) {
  DRAWERS[p.kind](ctx, p, p.t / p.life);
}
