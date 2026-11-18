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
import { WIDTH, HEIGHT } from './arena.js';
import { clamp } from './util.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const CAMERA = {
  decay: 1.9, // how much trauma drains per second (shipped: 1.9)
  shakeOffset: 8, // size of each shake wave in units; two are added, so full trauma moves up to about 16 (shipped: 8)
  shakeRotation: 0.018, // max screen rotation in radians when trauma is full, about 1 degree (shipped: .018)
};

// The camera's current state. Drawing reads x, y and rotation from here, and so do the test tools
export const camera = { trauma: 0, time: 0, x: 0, y: 0, rotation: 0 };

// Reset when a run starts, so aftershocks from the last run don't carry over
export function resetCamera() {
  camera.trauma = 0;
  camera.x = 0;
  camera.y = 0;
  camera.rotation = 0;
}

// Something big happened: add trauma, up to 1
export function addTrauma(amount) {
  camera.trauma = clamp(camera.trauma + amount, 0, 1);
}

// Called once per render frame (not per simulation step). elapsed is the real seconds this frame took
export function updateCamera(elapsed) {
  camera.time += elapsed; // our own time axis, we don't read the system clock
  camera.trauma = Math.max(0, camera.trauma - CAMERA.decay * elapsed);

  const shake = camera.trauma * camera.trauma; // squared: small events barely move, only big ones shake hard
  const t = camera.time;
  // Stack a few sines with different frequencies as noise, no random numbers: x and y use different frequencies, so it doesn't only shake along a diagonal
  camera.x = (Math.sin(t * 91) + Math.sin(t * 57.3)) * CAMERA.shakeOffset * shake;
  camera.y = (Math.cos(t * 83) + Math.sin(t * 49.1)) * CAMERA.shakeOffset * shake;
  camera.rotation = Math.sin(t * 71) * CAMERA.shakeRotation * shake;
}

// Call before drawing the world: translate and rotate around the screen center. Call endCamera when done drawing
export function beginCamera(ctx) {
  ctx.save();
  if (!juice.camera) return;
  ctx.translate(WIDTH / 2 + camera.x, HEIGHT / 2 + camera.y);
  ctx.rotate(camera.rotation);
  ctx.translate(-WIDTH / 2, -HEIGHT / 2);
}

export function endCamera(ctx) {
  ctx.restore();
}
