// Three tuning presets: weak (too weak), good (the shipped values = the defaults), over (overdone).
// Each lesson registers one set. Recording and test tools load this with page.evaluate(() => import('/dev/presets.js')),
// and the game itself (src/) doesn't know this file exists.
//
//   const { applyPreset } = await import('/dev/presets.js');
//   applyPreset('over');        // apply over to every registered lesson
//   applyPreset('weak', 2);     // apply only up to Lesson 2
//
// good isn't copied by hand: the moment this file loads, it takes a snapshot of the defaults in each src module, and good is that snapshot.
// A hand-copied version always drifts away from src. So load it before touching any tuning (the long run and the recording tool both do this).
// Every preset is "good + the values it changes itself", so applying over after weak leaves no leftover weak values.

import { EASE } from '../src/ease.js';
import { SQUASH } from '../src/squash.js';
import { STRETCH } from '../src/stretch.js';
import { FACE } from '../src/face.js';
import { WOBBLE } from '../src/wobble.js';
import { CHERRY } from '../src/cherry.js';
import { CAMERA } from '../src/camera.js';
import { HITSTOP } from '../src/hitstop.js';
import { PARTICLES } from '../src/particles.js';
import { STAINS } from '../src/stains.js';
import { TRAIL } from '../src/trail.js';
import { BLAST } from '../src/blast.js';
import { SOUND } from '../src/audio.js';
import { MIX } from '../src/audio-synth.js';

// weak and over only list the values to change. If a lesson has several tuning objects, register one entry for each (same lesson).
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
  {
    lesson: 3, // squash, stretch and faces: squash
    params: SQUASH,
    // the shipped game's value squashes only about 4% per hit, with no bounce back; the course demonstrates the bounce, so the default is bigger
    weak: { stiffness: 260, damping: 15, hitKick: 5, hitKickPerDamage: 0.15, hitKickMax: 9, slamKick: 16, heavyPower: 0 },
    over: { stiffness: 3000, damping: 6, limit: 0.8, hitKick: 300, hitKickPerDamage: 6, hitKickMax: 400, slamKick: 500 }, // squashed flat like a pancake, bouncing forever
  },
  {
    lesson: 3, // stretch and lean
    params: STRETCH,
    weak: { ballStretchMax: 0.03, ballSpin: 0.1, leanMax: 0.03, bobMax: 0, sloshHeight: 0.005 },
    over: { ballStretch: 0.0006, ballStretchMax: 1.2, ballSpin: 3, lean: 0.003, leanMax: 1, bobPerSpeed: 0.02, bobMax: 8, sloshHeight: 0.15 }, // ball stretched into a sausage, blender lying on its side
  },
  {
    lesson: 3, // faces
    params: FACE,
    weak: { gaze: 0.05, blenderGaze: [0.2, 0.2] },
    over: { gaze: 1.5, knockedSize: 1.4, knockedLine: 0.3, blenderGaze: [6, 6] }, // pupils bulge out of the eyes (offset bigger than the white's radius)
  },
  {
    lesson: 3, // walk wobble and spin
    params: WOBBLE,
    weak: { sway: 0.02, spin: 2 },
    over: { sway: 0.6, swayRate: 20, spin: 30, settle: 2 }, // like a drunk, spinning nonstop
  },
  {
    lesson: 3, // Homework: the cherry swells and shrinks before it explodes
    params: CHERRY,
    weak: { pulse: 0.03 },
    over: { pulse: 0.7, slowRate: 30, fastRate: 120 }, // swells like a balloon, shakes too fast to see
  },
  {
    lesson: 4, // screen shake and camera
    params: CAMERA,
    // weak: every big event gets only a tiny nudge, you can barely feel it
    weak: { shakeOffset: 2, shakeRotation: 0.004, explode: 0.1, hurt: 0.2, bossSlam: 0.2, bossDown: 0.3, fireKick: 0.5, kickMax: 1, zoomKick: 0.25, bossDownZoomKick: 0.1, bossEnterZoom: -0.01, bossLandTrauma: 0.15, bossLandZoomKick: 0.1 }, // zoomKick .25 is the shipped game's value: a scale of about 1.007, almost invisible
    // over: the syllabus's "common mistake" demo. Every hit shakes, every smash shakes, and it stacks, so the screen wobbles from start to finish; the zoom hits its cap (scale 1.064) and the damping is low, so it bounces several times
    over: { smashTrauma: 0.15, hitTrauma: 0.3, fireKick: 6, kickCooldown: 0, kickMax: 12, zoomKick: 3, zoomDamping: 4 },
  },
  {
    lesson: 5, // hit stop and white flash
    params: HITSTOP,
    // weak: the white flashes for only two frames, the hit stop is too short to see, getting bitten has almost no slow motion
    weak: { whiteTime: 0.03, stopBase: 0.008, stopPerDamage: 0.0004, stopMax: 0.015, killStop: 0.01, explodeStop: 0.01, bossSlamStop: 0.01, bossDownStop: 0.04, igniteStop: 0.02, hurtStop: 0.03, hurtSlow: 0.8, hurtSlowTime: 0.1, hurtFlash: 0.15, invincibleAlpha: 0.85 },
    // over: every hit stops, with no cooldown, every smash stops too, so one swing at ten fruit is a slideshow
    over: { lightStop: 0.2, cooldown: 0, killRadius: 0, killStop: 0.2, stopBase: 0.15, stopMax: 0.3 },
  },
  {
    lesson: 6, // particles
    params: PARTICLES,
    // weak: each fruit sprays a single drop and no chunks (the boss: three and one), you can barely see it
    weak: { dropBase: 1, dropPerSize: 0.5, dropMax: 3, dropRadius: [1, 2], dropSpeed: 80, dropSpeedPerSize: 0, chunkBase: 0, chunkPerSize: 0.3, chunkMax: 1, chunkSize: 3, dustCount: 2 },
    // over: sprays cover the fruit, fly far, last long, and have no cap (particle count shoots up to thousands)
    over: { max: Infinity, dropBase: 40, dropPerSize: 20, dropMax: 200, dropSpeed: 700, dropRadius: [5, 14], dropLife: [0.8, 2], dropDrag: 2, chunkBase: 12, chunkPerSize: 6, chunkMax: 80, chunkSize: 7, chunkLife: [1.5, 3], dustCount: 120, dustRadius: [14, 30], dustLife: [0.8, 1.6], dustAlpha: 0.7 },
  },
  {
    lesson: 6, // juice on the floor
    params: STAINS,
    weak: { floorAlpha: 0.3, splatAlpha: 0.4, dropAlpha: 0.3, dropStainChance: 0.1, sizePerRadius: 0.5, bossExtra: 0 }, // faint and tiny
    over: { floorAlpha: 1, splatAlpha: 1, dropAlpha: 1, dropStainChance: 1, sizePerRadius: 3, bossExtra: 8, streakLength: [2, 9] }, // the whole floor is painted over fast
  },
  {
    lesson: 6, // ball trail and fire
    params: TRAIL,
    weak: { sparkSpeed: 60, sparkRadius: [2, 4.5], points: 3, alpha: 0.1, hotAlpha: 0.15, width: 0.5, glowAlpha: 0.05, sparkRate: 3, igniteSparks: 0 },
    over: { points: 60, alpha: 0.9, hotAlpha: 1, width: 4, glowAlpha: 0.9, glowRadius: 5, sparkRate: 400, sparkRadius: [4, 9], igniteSparks: 120 }, // drags a comet tail, sparks never stop
  },
  {
    lesson: 6, // Homework: scorch mark and rings for the cherry explosion
    params: BLAST,
    weak: { scorchRadius: 20, rings: [{ from: 14, to: 40, life: 0.15, width: 2, color: '#fff7ea' }] },
    over: { scorchRadius: 130, rings: [{ from: 14, to: 600, life: 0.9, width: 40, color: '#fff7ea' }, { from: 10, to: 400, life: 0.7, width: 24, color: '#ff9420' }] }, // rings fill the whole screen
  },
  {
    lesson: 7, // sound: pitch, scale, whoosh, limits
    params: SOUND,
    // weak: every sound is exactly the same each time (no random pitch), smashes always play the same note (no scale), no whoosh
    weak: { pitch: [1, 1], scale: [0], octave: 0, whooshVolume: 0 },
    // over: no limits at all (the same sound plays every time, unlimited voices), so one swing at ten fruit piles up into mush; pitch jumps around, whoosh at max
    over: { pitch: [0.6, 1.6], maxVoices: Infinity, gap: {}, whooshVolume: 0.6, whooshFrom: 0 },
  },
  {
    lesson: 7, // sound: master volume
    params: MIX,
    weak: { volume: 0.1 }, // so quiet you can barely hear it
    over: { volume: 1.6 }, // every sound is loud (the limiter holds back the distortion, but it all ends up as one blob)
  },
];

// snapshot the src defaults on load; good is that snapshot
const GOOD = LESSONS.map((entry) => structuredClone(entry.params));

// name is 'weak', 'good' or 'over'; upTo is the last lesson to apply
export function applyPreset(name, upTo = Infinity) {
  LESSONS.forEach((entry, i) => {
    if (entry.lesson > upTo) return;
    Object.assign(entry.params, structuredClone(GOOD[i]), structuredClone(entry[name] ?? {}));
  });
}
