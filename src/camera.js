// Camera: screen shake.
//
// The core idea is called trauma, from 0 to 1:
//   - When something big happens, you add a bit. You don't set it to a value, so two big events in a row stack up
//   - It drops by a fixed 1.9 per second. No timer needed, leave it alone and it drains to zero by itself
//   - The actual shake size uses trauma squared: 0.3 barely moves, 0.9 shakes hard, so small events never turn into an earthquake
//
// This is a screen-layer effect. It updates with real elapsed time, not the simulation step's dt:
// The game pauses on the level-up cards, and the shake should still drain out, or the world behind the cards would stay stuck off-center until you pick one.
// It only changes the coordinates of the "draw the world" part. The game rules don't know it exists: the way the mouse maps to a target point is unchanged, and the HUD doesn't shake.

import { juice } from './juice.js';
import { on } from './events.js';
import { WIDTH, HEIGHT } from './arena.js';
import { clamp } from './util.js';
import { shakeScale } from './settings.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const CAMERA = {
  decay: 1.9, // how much trauma drains per second (shipped: 1.9)
  shakeOffset: 8, // size of each shake wave in units; two are added, so full trauma moves up to about 16 (shipped: 8)
  shakeRotation: 0.018, // max screen rotation in radians when trauma is full, about 1 degree (shipped: .018)

  // Which events shake, and how much trauma they add. Only big events shake. That's the point of this lesson
  explode: 0.32, // cherry explosion: medium, rare and dangerous (shipped: .32)
  hurt: 0.75, // got bitten: big, you must notice it right away (shipped: .75)
  bossSlam: 0.8, // boss slams down after a jump (shipped: .8)
  bossDown: 1, // boss goes down: the maximum, the biggest moment of the whole run (shipped: 1)
  smashTrauma: 0, // every fruit smashed: 0 means no shake. The shipped game adds .04 or more per fruit; that's why the trailer shakes from start to finish. The course removes it on purpose
  hitTrauma: 0, // every ball hit: 0 means no shake (the shipped game has no such field; the over preset uses it to show "shake on every hit")

  // Fire hit: not a shake, a push in the direction of the hit, for a feeling of weight
  fireKick: 2.5, // when a fire hit lands, push the screen this many units in the knockback direction (added in the tutorial edition)
  kickCooldown: 0.6, // for this many seconds after a push, more hits don't push: on fire it can hit several times a second, and a push on every hit would turn into constant shaking
  kickMax: 5, // chained pushes never go farther than this (they only stack when the cooldown is 0)
  kickDecay: 14, // how fast the pushed screen returns to center per second (higher returns faster)

  // Multi-smash: the camera zooms in a bit and springs back. It's a reward, not a warning, so it uses zoom, not shake
  multiCount: 4, // how many fruit smashed in a short time count as a multi-smash
  multiWindow: 0.3, // how long "a short time" is in seconds (counted in simulation time)
  zoomKick: 1, // the starting speed given to the zoom spring on a multi-smash, peak scale about 1.025. The shipped game uses .25 (scale about 1.007, almost invisible; it's in the weak preset). The course needs to show it, so the default is larger
  bossDownZoomKick: 0.9, // the zoom on boss down is even stronger (shipped: .9)
  zoomStiffness: 180, // spring stiffness: the farther the zoom is from 0, the harder it pulls back (shipped: 180)
  zoomDamping: 14, // spring damping: too small and it bounces forever (shipped: 14)
  zoomMin: -0.05, // lower limit of the zoom amount, negative means zoom out (shipped: -.05)
  zoomMax: 0.08, // upper limit of the zoom amount (shipped: .08)
  bossEnterZoom: -0.05, // Homework: when the boss drops from the sky, the camera pulls back to this zoom amount (negative = zoom out, about 4% farther)
  bossLandTrauma: 0.6, // Homework: trauma for the moment the boss lands
  bossLandZoomKick: 0.5, // Homework: how hard the camera springs back from the pulled-back position on landing
  zoomGain: 0.8, // turns the zoom amount into a screen scale: scale = 1 + zoom amount × this number (shipped: .8)
};

// The camera's current state. Drawing reads x, y and rotation from here, and so do the test tools
export const camera = { trauma: 0, time: 0, kickWait: 0, zoomRest: 0, zoom: 0, zoomV: 0, kickX: 0, kickY: 0, x: 0, y: 0, rotation: 0 };

// A multi-smash counts "within 0.3 seconds". That 0.3 seconds is game time (accumulated simulation steps), not real time:
// this way, when hit stop or slow motion comes later, "how many fruit smashed in 0.3 seconds" keeps the same meaning
let simTime = 0;
const recentKills = []; // times of the most recent smashes
let nextZoomTime = 0; // after a zoom, no more zooms until this time (when the boss goes down the whole field bursts at once, and we can't zoom ten times)

export function updateCameraClock(dt) {
  simTime += dt;
}

// Reset when a run starts, so aftershocks from the last run don't carry over
export function resetCamera() {
  camera.trauma = 0;
  camera.zoom = 0;
  camera.zoomRest = 0;
  camera.zoomV = 0;
  simTime = 0;
  nextZoomTime = 0;
  recentKills.length = 0;
  camera.kickX = 0;
  camera.kickY = 0;
  camera.kickWait = 0;
  camera.x = 0;
  camera.y = 0;
  camera.rotation = 0;
}

// Something big happened: add trauma, up to 1
export function addTrauma(amount) {
  camera.trauma = clamp(camera.trauma + amount, 0, 1);
}

// Push once toward (dirX, dirY) (a unit vector). The push distance has a limit
function kick(dirX, dirY) {
  if (camera.kickWait > 0) return; // still on cooldown
  camera.kickWait = CAMERA.kickCooldown;
  camera.kickX += dirX * CAMERA.fireKick;
  camera.kickY += dirY * CAMERA.fireKick;
  const length = Math.hypot(camera.kickX, camera.kickY);
  if (length > CAMERA.kickMax) {
    camera.kickX *= CAMERA.kickMax / length;
    camera.kickY *= CAMERA.kickMax / length;
  }
}

// Called once per render frame (not per simulation step). elapsed is the real seconds this frame took
export function updateCamera(elapsed) {
  camera.time += elapsed; // our own time axis, we don't read the system clock
  camera.trauma = Math.max(0, camera.trauma - CAMERA.decay * elapsed);

  // Zoom: a spring. A kick (zoomV) sends it out and it springs back to its rest position (normally 0, the pulled-back position when the boss enters)
  camera.zoomV += (-CAMERA.zoomStiffness * (camera.zoom - camera.zoomRest) - CAMERA.zoomDamping * camera.zoomV) * elapsed;
  camera.zoom = clamp(camera.zoom + camera.zoomV * elapsed, CAMERA.zoomMin, CAMERA.zoomMax);

  const shake = camera.trauma * camera.trauma; // squared: small events barely move, only big ones shake hard
  const t = camera.time;
  // Stack a few sines with different frequencies as noise, no random numbers: x and y use different frequencies, so it doesn't only shake along a diagonal
  camera.kickWait -= elapsed;
  const back = Math.exp(-CAMERA.kickDecay * elapsed); // the push decays back to center: fast at first, then easing in
  camera.kickX *= back;
  camera.kickY *= back;
  const scale = shakeScale(); // the shake strength the player picked in the settings panel, 0 to 1 (Lesson 9)
  camera.x = ((Math.sin(t * 91) + Math.sin(t * 57.3)) * CAMERA.shakeOffset * shake + camera.kickX) * scale;
  camera.y = ((Math.cos(t * 83) + Math.sin(t * 49.1)) * CAMERA.shakeOffset * shake + camera.kickY) * scale;
  camera.rotation = Math.sin(t * 71) * CAMERA.shakeRotation * shake * scale;
}

// Call before drawing the world: translate and rotate around the screen center. Call endCamera when done drawing
export function beginCamera(ctx) {
  ctx.save();
  if (!juice.camera) return;
  ctx.translate(WIDTH / 2 + camera.x, HEIGHT / 2 + camera.y);
  ctx.rotate(camera.rotation);
  const scale = 1 + camera.zoom * CAMERA.zoomGain;
  ctx.scale(scale, scale);
  ctx.translate(-WIDTH / 2, -HEIGHT / 2);
}

export function endCamera(ctx) {
  ctx.restore();
}

// -- Listen for events: whoever emits the event (the gameplay code) has no idea the camera exists --
// With the toggle off nothing is added, so every handler checks juice.camera on its first line.

// Ball hits a fruit: a hit while on fire (ball speed over the fire threshold) gives a directional push. info.dirX / dirY is the knockback direction
on('hit', (fruit, damage, info) => {
  if (!juice.camera) return;
  addTrauma(CAMERA.hitTrauma);
  if (info.onFire) kick(info.dirX, info.dirY);
});

// Smash a fruit: no shake by default (smashTrauma is 0). But we record the time to see if it's a multi-smash
on('kill', () => {
  if (!juice.camera) return;
  addTrauma(CAMERA.smashTrauma);
  recentKills.push(simTime);
  while (simTime - recentKills[0] > CAMERA.multiWindow) recentKills.shift(); // older than 0.3 seconds doesn't count
  if (recentKills.length >= CAMERA.multiCount && simTime >= nextZoomTime) {
    camera.zoomV += CAMERA.zoomKick;
    nextZoomTime = simTime + CAMERA.multiWindow;
  }
});

on('explode', () => {
  if (juice.camera) addTrauma(CAMERA.explode);
});

on('hurt', () => {
  if (juice.camera) addTrauma(CAMERA.hurt);
});

on('bossSlam', () => {
  if (juice.camera) addTrauma(CAMERA.bossSlam);
});

on('bossDown', () => {
  if (!juice.camera) return;
  addTrauma(CAMERA.bossDown);
  camera.zoomV += CAMERA.bossDownZoomKick;
});

// -- Lesson 4 homework solution: the boss entrance camera --
// The boss falls from the sky for 1.5 seconds: during that time we change the zoom spring's "rest position" to zoomed out, so the camera backs away within a fraction of a second and stays there;
// the moment it lands we set the rest position back to 0 and kick once, so the camera springs back and shakes. Again it's only visuals, gameplay has no idea.
on('bossEnter', () => {
  if (juice.camera) camera.zoomRest = CAMERA.bossEnterZoom;
});

on('land', (fruit) => {
  if (!juice.camera || !fruit.type.boss) return; // every fruit emits land when it lands, only the boss gets a camera reaction
  camera.zoomRest = 0;
  camera.zoomV += CAMERA.bossLandZoomKick;
  addTrauma(CAMERA.bossLandTrauma);
});
