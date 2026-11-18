// Lesson 3 homework solution: just before the cherry explodes it swells and shrinks, and the closer it is to exploding the faster it pulses.
//
// After ignition the fuse (fruit.fuse) counts down from 0.8 seconds to 0. We look at how much of the fuse has burned to decide how fast to pulse:
// right after ignition it breathes slowly, close to exploding it shakes rapidly, and the player knows at a glance "it's about to blow, run".
// Again it's only visuals: how the fuse counts down and when it explodes is gameplay in fruits.js, here we only read fuse.

import { fruits } from './fruits.js';
import { juice } from './juice.js';
import { clamp } from './util.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const CHERRY = {
  pulse: 0.16, // size of the swell and shrink: swells up to 1.16x at most, shrinks down to 0.84x at least (shipped: .16)
  slowRate: 14, // pulse speed right after ignition, in radians/second, about 2 times per second (the shipped game has no such field; it's fixed at 42)
  fastRate: 50, // pulse speed close to exploding, about 8 times per second (the shipped game is fixed at 42; the tutorial edition speeds it up because the syllabus homework asks for it)
  fuseTime: 0.8, // full length of the fuse, in seconds. Must match CHERRY_FUSE in fruits.js
};

// Every simulation step: for an ignited cherry, the pulse phase moves forward. The closer to exploding, the faster it moves
export function updateCherryPulse(dt) {
  if (!juice.squash) return;
  for (const fruit of fruits) {
    if (fruit.fuse <= 0) continue;
    const burned = clamp(1 - fruit.fuse / CHERRY.fuseTime, 0, 1); // 0 just ignited, 1 about to explode
    const rate = CHERRY.slowRate + (CHERRY.fastRate - CHERRY.slowRate) * burned;
    fruit.pulsePhase += dt * rate;
  }
}

// Used when drawing: how many times larger the whole cherry is right now
export function pulseScale(fruit) {
  if (fruit.fuse <= 0) return 1;
  return 1 + CHERRY.pulse * Math.sin(fruit.pulsePhase);
}
