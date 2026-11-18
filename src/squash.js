// Squash and rebound: when a fruit is hit, its body flattens first, then springs back.
//
// Key idea: this is only how it is drawn. The fruit's collision circle doesn't change at all,
// gameplay code (does the ball hit, does the fruit bite) never reads the sq and sqv fields.
// Time uses the simulation step's dt: later, when Lesson 5 adds hit stop, the spring freezes along with everything else.

import { fruits } from './fruits.js';
import { on } from './events.js';
import { juice } from './juice.js';
import { clamp } from './util.js';

// -- Tuning: one value per line --
// Spring formula as in the shipped game: velocity += (-deformation × stiffness - velocity × damping) × dt; deformation += velocity × dt × response.
// The shipped values (stiffness 260, damping 15, kick 5 to 14) are in the weak preset in presets.js: one hit squashes only 2 to 4%, no rebound.
// The course needs to show squash, then spring back, so the defaults are turned up: flattest at about 0.05 s, overshoots on the way back, settles in about a quarter of a second for a strawberry.
export const SQUASH = {
  stiffness: 10000, // Spring stiffness: the further from rest, the harder it pulls back. The stiffer, the faster it bounces (shipped: 260)
  damping: 18, // Damping: the faster it moves, the more it brakes. Too high and it won't rebound, too low and it jitters forever (shipped: 15)
  response: 0.06, // Ratio that converts spring velocity into deformation (shipped: .06)
  limit: 0.4, // Max squash (or stretch): 0.4 means 1.4 times as wide and 0.6 times as tall (shipped: ±.4)
  hitKick: 110, // When hit, the spring's starting velocity is at least this (shipped: 5)
  hitKickPerDamage: 3, // Higher damage kicks harder: this much more per point of damage (shipped: .15)
  hitKickMax: 90, // The damage bonus tops out at this, so the flattest it gets is 0.3 (shipped: 9)
  slamKick: 190, // Starting velocity when the boss lands, flattest about 0.3 (shipped: 16)
  heavyPower: 0.9, // Added in the tutorial edition: heavier fruit spring back slower; this exponent sets how much slower, and 0 matches the shipped game (all the same)
  heavyLimit: 4, // Added in the tutorial edition: mass above this stops getting slower (boss mass is 70, uncapped it would take tens of seconds to stand back up)
};

// In the shipped game every fruit bounces at the same speed. The syllabus says heavier fruit bounce slower, so the tutorial edition adds mass:
// for a fruit of mass m, stiffness is divided by m to the power 2p, damping by m to the power p, and the starting kick by m to the power p (p = heavyPower).
// That keeps the spring shape the same (same overshoot ratio, same flattest point), only the whole motion is m to the power p times slower:
// an apple (mass 1.9) takes about 1.8 times as long to settle as a strawberry (mass 1).
function heftOf(fruit) {
  return Math.min(fruit.mass, SQUASH.heavyLimit) ** SQUASH.heavyPower;
}

// Every simulation step: advance each fruit's spring one step
export function updateSquash(dt) {
  if (!juice.squash) return;
  for (const fruit of fruits) {
    // Spring: force = the further from rest, the harder it pulls, minus damping
    const heft = heftOf(fruit);
    const stiffness = SQUASH.stiffness / (heft * heft);
    fruit.sqv += (-fruit.sq * stiffness - (fruit.sqv * SQUASH.damping) / heft) * dt;
    fruit.sq = clamp(fruit.sq + fruit.sqv * dt * SQUASH.response, -SQUASH.limit, SQUASH.limit);
  }
}

// Used when drawing: returns [horizontal scale, vertical scale]. As it gets wider it gets flatter by the same amount, so the area stays about the same (volume preserved)
export function squashScale(fruit) {
  return [1 + fruit.sq, 1 - fruit.sq];
}

// When hit: kick the spring. Higher damage kicks harder, but there is a cap
on('hit', (fruit, damage) => {
  if (!juice.squash) return;
  const kick = SQUASH.hitKick + Math.min(SQUASH.hitKickMax, damage * SQUASH.hitKickPerDamage);
  fruit.sqv = Math.max(fruit.sqv, kick / heftOf(fruit)); // Use max: repeated hits don't kick it bigger and bigger, and don't overwrite a bigger force
});

// Boss lands: squash the whole body once (slam in boss.js emits bossSlam, carrying the boss itself)
on('bossSlam', (boss) => {
  if (juice.squash) boss.sqv = SQUASH.slamKick / heftOf(boss);
});
