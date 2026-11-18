// Easing: make things "speed up slowly and stop slowly", instead of jumping from A to B.
// This file has two things: the tuning numbers for every effect in this lesson (EASE), and the easing functions.

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const EASE = {
  follow: 22, // gain for the blender chasing the cursor, each second it closes "distance × this number" (shipped: 22)
  maxSpeed: 1700, // the blender's speed limit, units/second (shipped: 1700)

  gemPopSpeed: [50, 190], // sideways pop speed when a gem drops out, units/second (shipped: 50-190)
  gemPopUp: [170, 300], // upward pop speed, units/second (shipped: 170-300)
  gemGravity: 900, // gravity pulling gems down (shipped: 900)
  gemBounce: 0.4, // fraction that bounces back on landing; bounces that are too small stop (shipped: 0.4)
  gemFriction: 4, // fraction of speed lost per second sliding on the ground, computed with a power of e (shipped: 4)
  magnetRange: 150, // when the blender gets this close, the gem starts flying toward it (shipped: 150)
  firstPull: 0.3, // a gem can't be pulled until it has been out this long, or it would fly away right after popping (shipped: 0.3 seconds)
  autoPull: 1.5, // if it has been out this long and still not pulled, it flies over by itself, so nothing is missed (shipped: 1.5 seconds)
  windup: 0.15, // length of the windup: pull back and shrink (added in the tutorial edition, not in the shipped game; seconds)
  windupBack: 140, // speed of the windup pull-back, units/second (added in the tutorial edition)
  windupScale: 0.6, // how many times its size the windup shrinks to (added in the tutorial edition)
  release: 0.2, // how long it takes to spring back to normal size after the windup (added in the tutorial edition, seconds)
  gemAccel: 2600, // acceleration flying toward the blender, units/second² (shipped: 2600)
  gemMaxSpeed: 1500, // gem flight speed limit, units/second (shipped: 1500)
  vacuumGap: 0.02, // Homework "vacuum everything": how many seconds later each gem sets off than the one before it (the one a bit closer to the blender) (added in the tutorial edition)

  fallHeight: 640, // how high in the sky a fruit starts when it appears, the fall height is progress² × this number (shipped: 640)
  shadowStart: 0.25, // on appearing the shadow is only this many times its normal size, growing to 1x on landing (shipped: 0.25)
  ringFar: 1.7, // how many fruit radii the landing ring starts at (shipped: 1.7)
  ringNear: 1.0, // how many fruit radii it shrinks to the moment of landing (shipped: 1.0)
  bossJump: 170, // how high off the ground the boss is at the top of its jump, visuals only, collision unchanged (shipped: 170)
  bossShadow: 0.3, // how much the shadow shrinks when the boss is at the top (shipped: 0.3)

  dealTime: 0.42, // how long one card takes to come in, seconds (shipped: 0.42)
  dealGap: 0.07, // how much later cards 2 and 3 start than the one before, seconds (shipped: 0.07)
  dealRise: 60, // how far below its place a card starts before rising, units (shipped: 60)
  dealTilt: 8, // how many degrees a card is tilted at the start (shipped: 8)
  dealScale: 0.7, // how many times its size a card starts at (shipped: 0.7)
  dealOvershoot: 1.70158, // overshoot strength, bigger overshoots more (the standard easeOutBack value)
};

// How far along card number index is in coming in: returns { y, rotate, scale, alpha } (relative to where it finally rests)
// time is "how long the level-up screen has been open". Before it's this card's turn, alpha is 0 and it's invisible.
export function dealPose(index, time) {
  const progress = Math.min(1, Math.max(0, (time - index * EASE.dealGap) / EASE.dealTime));
  const left = 1 - easeOutBack(progress, EASE.dealOvershoot); // 1 is just started, 0 is in place; it goes negative on overshoot
  return {
    y: EASE.dealRise * left,
    rotate: ((EASE.dealTilt * Math.PI) / 180) * left,
    scale: 1 - (1 - EASE.dealScale) * left,
    alpha: Math.min(1, Math.max(0, 1 - left)),
  };
}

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
