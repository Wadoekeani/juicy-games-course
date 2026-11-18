// Expressions: the eyes follow the blender, eyes turn into >< when knocked flying, and the blender's eyes look where it's going.
//
// Nearly free to run, but a hundred fruit all staring at you at once makes the screen feel like "they're all coming for me".
// This file only does the "math": how far the pupils shift, how >< is drawn. The eyes themselves (whites, angry brows) are still drawn by fruit-art.js,
// and with the toggle off, every function below goes back to the dry version (pupils stay in the center, no face change).

import { juice } from './juice.js';
import { INK } from './art.js';

// -- Tuning: one value per line; (shipped: X) is the value in the shipped game --
export const FACE = {
  gaze: 0.36, // how far a fruit's pupil shifts from the center of the eye white, in eye-white radii (shipped: .36)
  knockedLine: 0.1, // line width of ><, in fruit radii, never thinner than 1.7 (shipped: .1)
  knockedSize: 0.6, // size of each stroke of ><, in eye-white radii (shipped: .6)
  blenderGaze: [1.3, 1.1], // max pupil shift of the blender, horizontal and vertical, in on-screen length (shipped: 1.3, 1.1)
  blenderMinSpeed: 30, // if the blender moves slower than this, the pupils stay in the middle (shipped: 30)
};

// A fruit's pupil: shifts toward target (the blender). Returns [horizontal, vertical]
export function pupilOffset(fruit, target, eyeRadius) {
  if (!juice.squash) return [0, 0];
  const dx = target.x - fruit.x;
  const dy = target.y - fruit.y;
  const distance = Math.hypot(dx, dy) || 1; // when stacked the distance is 0, can't divide by 0
  return [(dx / distance) * eyeRadius * FACE.gaze, (dy / distance) * eyeRadius * FACE.gaze];
}

// When knocked flying: flyTime > 0, the eyes turn into ><
export function isKnockedOut(fruit) {
  return juice.squash && fruit.flyTime > 0;
}

// Draw ><: the left eye is >, the right eye is <. The coordinate origin is the fruit's center
export function drawKnockedOutEyes(ctx, radius, eyeX, eyeY, eyeRadius) {
  const k = eyeRadius * FACE.knockedSize;
  ctx.beginPath();
  ctx.moveTo(-eyeX - k, eyeY - k); // left eye >
  ctx.lineTo(-eyeX + eyeRadius * 0.4, eyeY);
  ctx.lineTo(-eyeX - k, eyeY + k);
  ctx.moveTo(eyeX + k, eyeY - k); // right eye <
  ctx.lineTo(eyeX - eyeRadius * 0.4, eyeY);
  ctx.lineTo(eyeX + k, eyeY + k);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.7, radius * FACE.knockedLine);
  ctx.stroke();
}

// The blender's pupils: shift toward the moving direction, and return to the middle when it slows down
export function blenderPupilOffset(blender) {
  const speed = Math.hypot(blender.vx, blender.vy);
  if (!juice.squash || speed <= FACE.blenderMinSpeed) return [0, 0];
  return [(blender.vx / speed) * FACE.blenderGaze[0], (blender.vy / speed) * FACE.blenderGaze[1]];
}
