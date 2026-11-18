// Fruit falling from the sky, boss jumping up: all of it is only "how much higher it looks on screen", collision and position don't move at all.
// A fruit's x, y is always where it lands; what's computed here is "how much to lift it when drawing".

import { EASE } from './ease.js';
import { TAU } from './util.js';

// Just after appearing k = 1 (highest), on landing k = 0.
// Height uses k squared: it drops fast at first and slows as it lands, an ease-out like easeOutCubic.
function heightLeft(fruit) {
  return fruit.fallTime / fruit.fallMax;
}

// When drawing, how much the fruit is lifted
export function fruitLift(fruit) {
  if (fruit.fallTime > 0) return heightLeft(fruit) ** 2 * EASE.fallHeight;
  return Math.sin(fruit.jump * Math.PI) * EASE.bossJump; // boss jump: a simplified parabola, 0 at takeoff and landing, highest in the middle
}

// Shadow size: the lower the fruit, the bigger and darker the shadow
export function shadowScale(fruit) {
  if (fruit.fallTime > 0) return EASE.shadowStart + (1 - EASE.shadowStart) * (1 - heightLeft(fruit));
  return 1 - EASE.bossShadow * Math.sin(fruit.jump * Math.PI);
}

// Landing ring: tells you "something is about to crash down here", and it shrinks as it gets close to landing
// The ring is red because it stands for danger (rule: red is only for danger)
export function drawLandingRing(ctx, fruit) {
  if (fruit.fallTime <= 0) return;
  const near = 1 - heightLeft(fruit);
  const radius = fruit.radius * (EASE.ringFar - near * (EASE.ringFar - EASE.ringNear));
  ctx.beginPath();
  ctx.arc(fruit.x, fruit.y, radius, 0, TAU);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 61, 94, 0.5)';
  ctx.stroke();
}
