// Easing: make things "speed up slowly and stop slowly", instead of jumping from A to B.
// This file holds the easing functions. Each takes a progress t from 0 to 1 and returns the "apparent progress".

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
