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
function makeRandom() {
  let seed = (Math.random() * 2 ** 32) >>> 0;
  return {
    setSeed(value) {
      seed = value >>> 0;
    },
    next() {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

// Three random generators: one for gameplay, two for effects.
// If effects (which way a gem bounces, the particles later) also drew from the gameplay one, juice on or off would make the fruit in the whole run look different,
// and the comparison videos wouldn't be the same run. So effect randomness always uses fxRandom or lookRandom, never touches random01.
//
// Why two for effects? Which way a gem bounces (fxRandom) affects whether you can pick it up, so it counts as part of gameplay;
// the phase of a fruit's walking sway (lookRandom) is only looks, and is drawn whether the toggle is on or not.
// If the two shared one generator, flipping the toggle would change the number of draws, and the gem trajectories would change with it.
const gameRandom = makeRandom();
const fxRandomGenerator = makeRandom();
const lookRandomGenerator = makeRandom();

export function setSeed(value) {
  gameRandom.setSeed(value);
  fxRandomGenerator.setSeed(value + 0x9e3779b9); // Add a fixed number so the generators don't draw the same numbers
  lookRandomGenerator.setSeed(value + 0x7f4a7c15);
}

export function random01() {
  return gameRandom.next();
}

export function random(min, max) {
  return min + random01() * (max - min);
}

// Random numbers for effects (used the same way as random)
export function fxRandom(min, max) {
  return min + fxRandomGenerator.next() * (max - min);
}

// Random numbers for fruit looks (used the same way as random): drawn once when each fruit is born, whether the toggle is on or not
export function lookRandom(min, max) {
  return min + lookRandomGenerator.next() * (max - min);
}
