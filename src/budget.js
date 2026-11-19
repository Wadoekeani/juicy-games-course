// Effect budget: the more fruit on the field, the fewer particles each kill sprays.
// With only 20 fruit on the field, each should get a little firework; with 200 fruit, if each sprays 11 drops, the screen turns into a sea of red,
// and you can't even tell which one burst. So "individual effects" should shrink as the "total" grows: important things get loud, things that fill the field get quiet.

import { fruits } from './fruits.js';
import { juice } from './juice.js';
import { clamp } from './util.js';

// -- Tuning: one value per line (the shipped game has no such mechanism; the start matches Lesson 6's 11 drops, the end is the waves' cap of 200) --
export const BUDGET = {
  fewFruits: 20, // at this many fruit or fewer on the field, every fruit sprays in full
  manyFruits: 200, // at this many fruit or more on the field, every fruit sprays the minimum
  dropsFew: 11, // when the field is nearly empty, how many drops one "standard size" fruit (radius 15) sprays
  dropsMany: 4, // when the field is crowded, how many drops the same fruit sprays
};

// Turn the current number of fruit on the field into a "juice drop multiplier": 1 is full spray, dropsMany / dropsFew is the minimum. In between, a straight line connects them
export function effectScale() {
  if (!juice.readable) return 1; // off means the previous lesson's look: no reduction
  const crowd = clamp((fruits.length - BUDGET.fewFruits) / (BUDGET.manyFruits - BUDGET.fewFruits), 0, 1); // 0 = few, 1 = many
  return (BUDGET.dropsFew + (BUDGET.dropsMany - BUDGET.dropsFew) * crowd) / BUDGET.dropsFew;
}

// How many drops a standard size (strawberry) fruit sprays at this moment; particles.js uses it to work out the drops for each kind of fruit
export function standardDrops() {
  return BUDGET.dropsFew * effectScale();
}
