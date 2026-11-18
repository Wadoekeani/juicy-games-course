// Easing: make things "speed up slowly and stop slowly", instead of jumping from A to B.
// This file has two things: the tuning numbers for every effect in this lesson (EASE), and the easing functions.

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const EASE = {
  follow: 22, // gain for the blender chasing the cursor, each second it closes "distance × this number" (shipped: 22)
  maxSpeed: 1700, // the blender's speed limit, units/second (shipped: 1700)
};

// -- Easing functions: take a progress t from 0 to 1 and return the "apparent progress" --

// Fast at the start, slower and slower as it stops (decay): good for "fly in and stop"
export function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

// Overshoots a bit and comes back: good for "pop out". The bigger overshoot, the further it overshoots (1.70158 overshoots by about 10%)
export function easeOutBack(t, overshoot = 1.70158) {
  const c = t - 1;
  return 1 + c * c * ((overshoot + 1) * c + overshoot);
}

// Slow at both ends, fast in the middle: good for "shrink a bit, then release"
export function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
}
