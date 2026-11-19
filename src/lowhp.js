// Low health: with only one heart left, a red glow rings the screen edge and the last heart follows the heartbeat.
// Red is danger here too: the next bite ends it. It only reads blender.hp and doesn't touch gameplay.

import { blender } from './blender.js';
import { juice } from './juice.js';
import { WIDTH, HEIGHT } from './arena.js';
import { warnClock } from './warn-look.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const LOWHP = {
  alpha: 0.24, // base opacity of the vignette (shipped: .24)
  pulse: 0.1, // how much brighter the vignette gets with the heartbeat (shipped: .1)
  rate: 8, // heartbeat speed, radians / s, about 1.3 beats per second (shipped: 8)
  inner: 0.42, // the vignette starts turning red at this multiple of the screen's short side (shipped: .42)
  outer: 0.72, // it reaches full red at this multiple of the long side (shipped: .72)
  heartGrow: 0.3, // how much the last heart swells on a heartbeat (shipped: about .3)
  heartLift: 2, // how many units the last heart jumps up on a heartbeat
};

export function isLowHp() {
  return juice.readable && blender.hp === 1;
}

// The heartbeat rhythm: 0 to 1, sharp one beat at a time (take the positive half of sin, then square it, like "thump-thump")
export function heartbeat() {
  if (!isLowHp()) return 0;
  return Math.max(0, Math.sin(warnClock.time * LOWHP.rate)) ** 2;
}

// Drawn above the world, below the HUD
export function drawLowHpVignette(ctx) {
  if (!isLowHp()) return;
  const gradient = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * LOWHP.inner, WIDTH / 2, HEIGHT / 2, WIDTH * LOWHP.outer);
  gradient.addColorStop(0, 'rgba(255, 61, 94, 0)');
  gradient.addColorStop(1, '#ff3d5e');
  ctx.globalAlpha = LOWHP.alpha + LOWHP.pulse * heartbeat();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.globalAlpha = 1;
}
