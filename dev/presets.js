// Three tuning presets: weak (too weak), good (the shipped values = the defaults), over (overdone).
// Each lesson registers one set. Recording and test tools load this with page.evaluate(() => import('/dev/presets.js')),
// and the game itself (src/) doesn't know this file exists.
//
//   const { applyPreset } = await import('/dev/presets.js');
//   applyPreset('over');        // apply over to every registered lesson
//   applyPreset('weak', 2);     // apply only up to Lesson 2

import { EASE } from '../src/ease.js';

// good lists "every value for this lesson" (same as the defaults in src), so switching from over back to good restores everything.
// weak and over only list the values to change; anything not listed stays as it is.
const LESSONS = [
  {
    lesson: 2, // easing
    params: EASE,
    weak: {
      follow: 5, // too slow to catch up: like dragging a bag behind you
      maxSpeed: 600,
      gemPopSpeed: [20, 60],
      gemPopUp: [60, 100],
      gemAccel: 500,
      gemMaxSpeed: 450,
      magnetRange: 60,
      autoPull: 4,
      windupBack: 20,
      fallHeight: 160,
      bossJump: 50,
      dealTime: 0.15,
      dealGap: 0.02,
      dealRise: 15,
      dealTilt: 2,
      dealScale: 0.95,
      dealOvershoot: 0,
    },
    good: {
      follow: 22,
      maxSpeed: 1700,
      gemPopSpeed: [50, 190],
      gemPopUp: [170, 300],
      gemGravity: 900,
      gemBounce: 0.4,
      gemFriction: 4,
      magnetRange: 150,
      firstPull: 0.3,
      autoPull: 1.5,
      windup: 0.15,
      windupBack: 140,
      windupScale: 0.6,
      release: 0.2,
      gemAccel: 2600,
      gemMaxSpeed: 1500,
      vacuumGap: 0.02,
      fallHeight: 640,
      shadowStart: 0.25,
      ringFar: 1.7,
      ringNear: 1.0,
      bossJump: 170,
      bossShadow: 0.3,
      dealTime: 0.42,
      dealGap: 0.07,
      dealRise: 60,
      dealTilt: 8,
      dealScale: 0.7,
      dealOvershoot: 1.70158,
    },
    over: {
      follow: 100, // too fast: it covers 90% in one frame, same as no easing (any higher and it overshoots and jitters)
      maxSpeed: 6000,
      gemPopSpeed: [200, 500],
      gemPopUp: [500, 800],
      gemAccel: 12000,
      gemMaxSpeed: 4000,
      magnetRange: 600,
      windup: 0.5,
      windupBack: 400,
      windupScale: 0.2,
      fallHeight: 2000,
      ringFar: 3,
      bossJump: 450,
      bossShadow: 0.6,
      dealTime: 1,
      dealGap: 0.3,
      dealRise: 300,
      dealTilt: 45,
      dealScale: 0.1,
      dealOvershoot: 5,
    },
  },
];

// name is 'weak', 'good' or 'over'; upTo is the last lesson to apply
export function applyPreset(name, upTo = Infinity) {
  for (const entry of LESSONS) {
    if (entry.lesson > upTo) continue;
    Object.assign(entry.params, structuredClone(entry[name]));
  }
}
