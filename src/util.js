// Small utilities: math and randomness. Used all over the game.

export const TAU = Math.PI * 2;

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Squared distance from point (px, py) to segment (ax, ay)-(bx, by).
// When the ball is fast, one frame can move tens of units, and checking only the end point would pass through a fruit,
// so we check whether the whole path traveled this frame touched anything.
export function distanceToSegmentSquared(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lengthSquared, 0, 1);
  const cx = ax + dx * t - px;
  const cy = ay + dy * t - py;
  return cx * cx + cy * cy;
}

// Seeded random numbers (mulberry32).
// Same seed, same inputs, and the fruit fall from the same places every time.
// Recording comparison videos of the same run at the same moment depends on it.
let seed = (Math.random() * 2 ** 32) >>> 0;

export function setSeed(value) {
  seed = value >>> 0;
}

export function random01() {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function random(min, max) {
  return min + random01() * (max - min);
}
